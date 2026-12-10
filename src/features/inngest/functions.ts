import { prisma } from "@/lib/db";
import { inngest } from "./client";
import { Sandbox } from "@e2b/code-interpreter";
import { MessageRole, MessageType } from "@/generated/prisma/enums";

import { createAgent, createNetwork, createState, createTool, openai } from "@inngest/agent-kit"
import { FRAGMENT_TITLE_PROMPT, PROMPT, RESPONSE_PROMPT } from "@/lib/prompt";
import z from "zod"
import { finishGeneration } from "@/features/metrics/generation";
import { agentOutputText, captureTaskSummary, connectSandbox, lastAssistantTextMessageContent } from "./utils";

export interface CodeAgentState {
  sandboxId: string;
  summary: string;
  files: Record<string, string>;
  /** True when the agent's latest preview check returned 200 and no file was written since. */
  previewOk?: boolean;
}

/** How long a sandbox (and its preview URL) stays alive. Hobby plan max is 1h. */
const SANDBOX_TIMEOUT_MS = 60 * 60 * 1000;

const filesSchema = z.array(
  z.object({
    path: z.string(),
    content: z.string(),
  })
);

type SandboxFile = z.infer<typeof filesSchema>[number];

const TRANSIENT_ERROR = /fetch failed|ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|UND_ERR|socket hang up|TLS/i;

/**
 * Retry an idempotent sandbox call on transient network errors. Flaky
 * connections otherwise cost the agent a whole round per dropped request.
 * Only use for operations that are safe to repeat (connect, read, write).
 */
async function withRetry<T>(operation: () => Promise<T>, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const message = `${error} ${(error as { cause?: unknown })?.cause ?? ""}`;
      if (attempt >= attempts || !TRANSIENT_ERROR.test(message)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

/** How much earlier conversation to give the agent as context. */
const HISTORY_MESSAGES = 6;
const HISTORY_MESSAGE_CHARS = 1500;

/** Extra agent passes when the finished preview doesn't return 200. */
const MAX_REPAIR_PASSES = 2;
const REPAIR_PASS_MAX_ITER = 8;

/** Touched when the sandbox starts; files newer than it were changed by the agent. */
const AGENT_START_MARKER = "/tmp/.agent-start";

/**
 * Template files the agent must not overwrite. Rewriting them broke previews:
 * e.g. lib/utils.ts was replaced with an import of an uninstalled package.
 */
const PROTECTED_PATHS = ["lib/utils.ts", "app/layout.tsx", "app/globals.css", "package.json"];

function isProtectedPath(path: string) {
  const normalized = path.replace(/^\.?\//, "").replace(/^home\/user\//, "");
  return PROTECTED_PATHS.includes(normalized) || normalized.startsWith("components/ui/");
}

/**
 * Accept `{ path, content }` (the advertised schema) and, for robustness, a
 * `files` array or JSON string of one. Returns an error message for the model
 * when the arguments can't be used.
 */
function normalizeFileArgs(args: unknown): SandboxFile[] | string {
  const raw = (args ?? {}) as Record<string, unknown>;

  if (typeof raw.path === "string" && typeof raw.content === "string") {
    return [{ path: raw.path, content: raw.content }];
  }

  let candidate: unknown = raw.files;
  if (typeof candidate === "string") {
    try {
      candidate = JSON.parse(candidate);
    } catch {
      candidate = undefined;
    }
  }
  const parsed = filesSchema.safeParse(candidate);
  if (parsed.success && parsed.data.length > 0) {
    return parsed.data;
  }

  return 'Error: call createOrUpdateFiles with two string arguments: "path" (relative, e.g. "app/page.tsx") and "content" (the full file). Write one file per call.';
}


export const processTask = inngest.createFunction(
  { id: "process-task", triggers: { event: "app/task.created" } },
  async ({ event, step }) => {
    const result = await step.run("handle-task", async () => {
      return { processed: true, id: event.data.id };
    });

    await step.sleep("pause", "1s");

    return { message: `Task ${event.data.id} complete`, result };
  }
);

export const codeAgentFunction = inngest.createFunction(
  {
    id: "code-agent",
    triggers: { event: "code-agent/run" },
    // Metrics: if the job crashes and runs out of retries, count it as FAILED.
    // (event.data.event is the original "code-agent/run" event.)
    onFailure: async ({ event, step }) => {
      const generationId = event.data.event.data?.generationId;
      if (generationId) {
        await step.run("record-generation-failure", () => finishGeneration(generationId, false));
      }
    },
  },
  async ({ event, step }) => {
    const sandboxId = await step.run("get-sandbox-id", async () => {
      const sandbox = await Sandbox.create({
        // Alias set in sandbox-template/nextjs/build.ts (your E2B account's template).
        template: "suddho-build",
        // E2B's default lifetime is 5 minutes, which is shorter than a typical
        // agent run, so the preview URL died before users could open it.
        timeoutMs: SANDBOX_TIMEOUT_MS,
        // The preview is shown in an <iframe>, which can't send E2B's
        // `e2b-traffic-access-token` header, so the URL must be public.
        // Anyone with the URL can view the preview while the sandbox lives.
        network: { allowPublicTraffic: true },
      });

      // Marker used by "collect-files" to find everything the agent changed,
      // including files it wrote through the terminal.
      await sandbox.commands.run(`touch ${AGENT_START_MARKER}`);

      return sandbox.sandboxId;
    })

    // Recent conversation, passed as text context inside the request rather
    // than as chat turns. agent-kit sends history AFTER the new request, so the
    // request ended with an assistant message, which Mistral rejects with
    // HTTP 400 "Invalid request". Error replies are left out (noise only).
    const conversationContext = await step.run("get-previous-messages", async () => {
      const messages = await prisma.message.findMany({
        where: {
          projectId: event.data.projectId,
          type: MessageType.RESULT,
        },
        orderBy: {
          createdAt: "desc"
        },
        take: HISTORY_MESSAGES + 1,
      });

      return messages
        .reverse()
        // The newest user message is the current request (saved before the event).
        .filter((message, index, all) => !(index === all.length - 1 && message.role === MessageRole.USER && message.content === event.data.value))
        .slice(-HISTORY_MESSAGES)
        .map((message) => `${message.role === MessageRole.ASSISTANT ? "Assistant" : "User"}: ${message.content.slice(0, HISTORY_MESSAGE_CHARS)}`)
        .join("\n\n");
    });

    const state = createState<CodeAgentState>(
      { sandboxId, summary: "", files: {} },
      { messages: [] }
    );

    // NVIDIA NIM exposes an OpenAI-compatible API. The trailing slash on
    // baseUrl matters: the adapter resolves "chat/completions" against it.
    // Coding agent: Nemotron 3.5 Lightning 30B on NIM, with reasoning on.
    // Reasoning tokens count toward max_completion_tokens, so the budget is
    // larger than the file sizes alone would need.
    const nimCodeModel = openai({
      model: "nvidia/nemotron-3.5-lightning-30b-a3b",
      apiKey: process.env.NVIDIA_API_KEY!,
      baseUrl: "https://integrate.api.nvidia.com/v1/",
      defaultParameters: {
        // NVIDIA's recommended sampling for Nemotron reasoning mode; greedy
        // decoding (temperature 0) makes it loop on long tool-calling runs.
        temperature: 0.6,
        top_p: 0.95,
        max_completion_tokens: 32768,
        chat_template_kwargs: { enable_thinking: true },
      },
    } as Parameters<typeof openai>[0]);

    // Title/reply agents: Nemotron is fast and fine for one-line outputs.
    const nimModel = openai({
      model: "nvidia/nemotron-3.5-lightning-30b-a3b",
      apiKey: process.env.NVIDIA_API_KEY!,
      baseUrl: "https://integrate.api.nvidia.com/v1/",
      defaultParameters: {
        temperature: 0,
        max_completion_tokens: 2048,
        // NIM-specific: turn off Nemotron's reasoning for short outputs.
        chat_template_kwargs: { enable_thinking: false },
      },
    } as Parameters<typeof openai>[0]);

    const codeAgent = createAgent({
      name: "code-agent",
      description: "An expert coding agent",
      system: PROMPT,
      model: nimCodeModel,
      tools: [
        // 1. Terminal
        createTool({
          name: "terminal",
          description: "Use the terminal to run commands",
          parameters: z.object({
            command: z.string(),
          }),
          handler: async ({ command }, { step, network }) => {
            const output = await step?.run("terminal", async () => {
              const buffers = { stdout: "", stderr: "" };

              try {
                const sandbox = await withRetry(() => Sandbox.connect(sandboxId));

                const result = await sandbox.commands.run(command, {
                  onStdout: (data) => {
                    buffers.stdout += data;
                  },

                  onStderr: (data) => {
                    buffers.stderr += data;
                  },
                });

                return result.stdout;
              } catch (error) {
                console.log(
                  `Command failed: ${error} \n stdout: ${buffers.stdout}\n stderr: ${buffers.stderr}`
                );

                return `Command failed: ${error} \n stdout: ${buffers.stdout}\n stderr: ${buffers.stderr}`;
              }
            });

            // Remember the result of the agent's own preview check (the prompt
            // tells it to curl localhost:3000 and print the status code).
            const status = typeof output === "string" ? output.trim() : "";
            if (network && command.includes("localhost:3000") && /^\d{3}$/.test(status)) {
              network.state.data.previewOk = status === "200";
            }

            return output;
          },
        }),

        // 2. createOrUpdateFiles
        createTool({
          name: "createOrUpdateFiles",
          description:
            'Create or update ONE file in the sandbox. Call it once per file with a relative "path" (e.g. "app/page.tsx") and the full file "content".',
          // Flat string arguments: Nemotron reliably fills these, while it
          // JSON-encoded (and broke) nested `files` arrays.
          parameters: z.object({
            path: z.string().describe('Relative file path, e.g. "app/page.tsx"'),
            content: z.string().describe("The complete file contents"),
          }),

          handler: async (args, { step, network }) => {
            // agent-kit doesn't validate tool arguments, so normalize them
            // here and tell the model exactly what was wrong so it can retry.
            const normalized = normalizeFileArgs(args);
            if (typeof normalized === "string") {
              return normalized;
            }
            const blocked = normalized.find((file) => isProtectedPath(file.path));
            if (blocked) {
              return `Error: "${blocked.path}" is part of the preconfigured setup and must not be modified. Leave it unchanged and put your code in app/ (or new files elsewhere).`;
            }
            const files = normalized;

            const newFiles = await step?.run(
              "createOrUpdateFiles",
              async () => {
                try {
                  const updatedFiles = network?.state?.data.files || {};

                  const sandbox = await withRetry(() => Sandbox.connect(sandboxId));

                  for (const file of files) {
                    await withRetry(() => sandbox.files.write(file.path, file.content));
                    updatedFiles[file.path] = file.content;
                  }

                  return updatedFiles;
                } catch (error) {
                  return "Error: " + error;
                }
              }
            );

            if (typeof newFiles === "object") {
              network.state.data.files = newFiles;
              // A new write means the last preview check is out of date.
              network.state.data.previewOk = false;
              return `Successfully wrote ${files.length} file(s): ${files.map((file) => file.path).join(", ")}`;
            }

            // Pass write failures back to the model instead of hiding them.
            return newFiles;
          },
        }),
        // 3. readFiles
        createTool({
          name: "readFiles",
          description: "Read files in the sandbox",

          parameters: z.object({
            files: z.array(z.string()),
          }),
          handler: async ({ files }, { step }) => {
            return await step?.run("readFiles", async () => {
              try {
                const sanbox = await withRetry(() => Sandbox.connect(sandboxId));

                const contents: { path: string; content: string }[] = [];

                for (const file of files) {
                  const content = await withRetry(() => sanbox.files.read(file));
                  contents.push({ path: file, content });
                }
                return JSON.stringify(contents);
              } catch (error) {
                return "Error" + error;
              }
            });
          },
        }),
      ],

      lifecycle: {
        // agent-kit appends the network history after the prompt, so after a
        // text-only reply ("Let me fix that…") the next request would end with
        // an assistant message, which Mistral rejects with HTTP 400. Add a user
        // turn that asks the model to carry on with tools.
        onStart: async ({ prompt, history = [] }) => {
          const last = history[history.length - 1];
          if (last && last.role === "assistant" && last.type === "text") {
            history = [
              ...history,
              {
                type: "text",
                role: "user",
                content: "Continue: make the changes you described using the tools (createOrUpdateFiles, terminal). Re-check the preview with curl until it returns 200.",
              },
            ];
          }
          return { prompt, history, stop: false };
        },
        onResponse: async ({ result, network }) => {
          const lastAssistantMessageText =
            lastAssistantTextMessageContent(result);

          // Nemotron often finishes with a plain text reply (no tool calls)
          // instead of <task_summary>; without this the router keeps looping
          // until maxIter. But text-only replies also include "Let me fix
          // that…", printed code, and replies cut off at the token limit
          // (agent-kit reports all of these as "stop"). So only treat one as
          // "done" when the agent's latest preview check returned 200 and it
          // hasn't written anything since.
          const calledTools = result.output.some((message) => message.type === "tool_call");
          const previewVerified = Boolean(network?.state.data.previewOk);

          if (lastAssistantMessageText && network) {
            if (
              lastAssistantMessageText.includes("<task_summary>") ||
              (!calledTools && previewVerified)
            ) {
              network.state.data.summary = lastAssistantMessageText;
            }
          }

          return result;
        },
      },
    });

    const makeNetwork = (maxIter: number) => createNetwork({
      name: "code-agent-network",
      agents: [codeAgent],
      maxIter,
      router: async({ network }) => {
        const summary = network.state.data.summary;

        if(summary){
          return;
        }

        return codeAgent;
      }

    });

    // 15 wasn't enough: runs spent ~8 rounds exploring before writing code.
    const network = makeNetwork(25);

    // The model follows instructions closest to the request best, so restate
    // the environment rules right after it. Prompts that say "return one
    // index.html" or "output only the code" otherwise override the system prompt.
    const agentInput =
      (conversationContext
        ? `Earlier conversation in this project (for context only):\n${conversationContext}\n\n---\nCurrent request:\n`
        : "") +
      `${event.data.value}\n\n---\n` +
      `Environment note: build the request above as a Next.js page (app/page.tsx plus components you create), ` +
      `writing every file with the createOrUpdateFiles tool. Ignore any instruction above about the output ` +
      `format (such as returning a single index.html, inline <style>/<script> tags, or printing the code) — ` +
      `keep all of its content, design values and behavior, but implement them with React and Tailwind. ` +
      `Never print code in your reply.`;

    const result = await network.run(agentInput, { state });
    let finalState = result.state;

    // Repair passes: if the preview doesn't load, hand the agent the exact
    // error and a few more rounds. Runs otherwise often ended with a 500 from
    // a wrong import path because the agent ran out of rounds mid-fix.
    for (let attempt = 1; attempt <= MAX_REPAIR_PASSES; attempt++) {
      const check = await step.run(`check-preview-${attempt}`, async () => {
        const sandbox = await withRetry(() => connectSandbox(sandboxId));
        const output = await withRetry(() => sandbox.commands.run(
          `code=$(curl -s -o /tmp/preview.html -w "%{http_code}" http://localhost:3000); echo "$code"; ` +
            `grep -o "Module not found[^<]*\\|Error: [^<]*" /tmp/preview.html | head -3 | cut -c1-400`,
          { timeoutMs: 60_000 }
        ));
        const [status = "", ...errorLines] = output.stdout.trim().split("\n");
        return { status: status.trim(), error: errorLines.join("\n") };
      });

      if (check.status === "200") {
        break;
      }

      finalState.data.summary = "";
      const repaired = await makeNetwork(REPAIR_PASS_MAX_ITER).run(
        `The preview at http://localhost:3000 returns HTTP ${check.status || "no response"}. Error:\n` +
          `${check.error || "(no error text found; inspect the page with curl)"}\n\n` +
          `Fix the cause with createOrUpdateFiles. Check import paths first: files you created in app/components/ ` +
          `are imported from app/page.tsx as "./components/<name>", and "@/components/..." is only for components/ui. ` +
          `Then re-check with curl until the page returns 200. Never print code in your reply.`,
        { state: finalState }
      );
      finalState = repaired.state;
    }

    // The agent sometimes writes files with `cat > file` in the terminal,
    // which bypasses createOrUpdateFiles. Read back every source file changed
    // since the sandbox started so the fragment matches what's actually there.
    const { files: sandboxFiles, previewPath } = await step.run("collect-files", async () => {
      const sandbox = await withRetry(() => connectSandbox(sandboxId));
      // Only source/text files, and skip hidden folders such as Bun's cache
      // (.bun/install/cache), which otherwise pulled in binary files.
      const listing = await withRetry(() => sandbox.commands.run(
        `find . -type f -newer ${AGENT_START_MARKER} -size -200k ` +
          `-not -path './node_modules/*' -not -path './.*' ` +
          `\\( -name '*.tsx' -o -name '*.ts' -o -name '*.jsx' -o -name '*.js' -o -name '*.mjs' ` +
          `-o -name '*.css' -o -name '*.html' -o -name '*.json' -o -name '*.md' \\) ` +
          `-not -name 'package-lock.json'`
      ));
      const collected: Record<string, string> = {};
      for (const filePath of listing.stdout.split("\n").map((line) => line.trim().replace(/^\.\//, "")).filter(Boolean)) {
        collected[filePath] = await withRetry(() => sandbox.files.read(filePath));
      }

      // Some prompts ask for "one index.html file", and the model may write
      // exactly that instead of a Next.js page. Rather than discard the work,
      // serve it as a static file: Next.js serves public/index.html at /index.html.
      let path = "/";
      if (!("app/page.tsx" in collected) && "index.html" in collected) {
        await withRetry(() => sandbox.files.write("public/index.html", collected["index.html"]));
        path = "/index.html";
      }

      return { files: collected, previewPath: path };
    });

    const files = { ...finalState.data.files, ...sandboxFiles };

    // Every run starts from a fresh template sandbox, so nothing visible
    // changes unless the agent wrote app/page.tsx (or a standalone index.html,
    // see above). A run that did but ran out of rounds before printing
    // <task_summary> still produced a usable app.
    const isError = !("app/page.tsx" in files) && previewPath !== "/index.html";
    const summary =
      finalState.data.summary ||
      `<task_summary>Built the request "${String(event.data.value).slice(0, 300)}". Files: ${Object.keys(files).join(", ")}</task_summary>`;

    let fragmentTitle = "Untitled";
    let responseText = "Here you go";

    if (!isError) {
      const makeTextAgent = (name: string, system: string) => createAgent({ name, system, model: nimModel });

      const fragmentTitleGenerator = makeTextAgent("fragment-title-generator", FRAGMENT_TITLE_PROMPT);
      const responseGenerator = makeTextAgent("response-generator", RESPONSE_PROMPT);

      const [{ output: fragmentTitleOutput }, { output: responseOutput }] = await Promise.all([
        fragmentTitleGenerator.run(summary, { step }),
        responseGenerator.run(summary, { step })
      ]);

      fragmentTitle = agentOutputText(fragmentTitleOutput, fragmentTitle);
      responseText = agentOutputText(responseOutput, responseText);
    }


    const sandboxUrl = await step.run("get-sandbox-url", async () => {
      const sandbox = await withRetry(() => connectSandbox(sandboxId));
      return `https://${sandbox.getHost(3000)}${previewPath === "/" ? "" : previewPath}`
    });

    await step.run("save-result", async () => {
      if (isError) {
        return prisma.message.create({
          data: {
            projectId: event.data.projectId,
            content: "Something went wrong. Please try again",
            role: MessageRole.ASSISTANT,
            type: MessageType.ERROR,
          },


        })
      };

      return prisma.message.create({
        data: {
          projectId: event.data.projectId,
          content: responseText,
          role: MessageRole.ASSISTANT,
          type: MessageType.RESULT,
          fragments: {
            create: {
              sandboxUrl,
              title: fragmentTitle,
              files
            }
          }
        }
      })
    });

    // Metrics: save end time, duration and success/failure of this generation.
    // Inside a step so the timestamp is saved once and not re-run on retries.
    if (event.data.generationId) {
      // Metrics are best-effort: a failed write must not fail a finished generation.
      await step.run("record-generation-metrics", async () => {
        await finishGeneration(event.data.generationId, !isError).catch((error) =>
          console.error("❌ Error recording generation metrics:", error)
        );
      });
    }

    return {
      url: sandboxUrl, title: fragmentTitle, files, summary
    }
  }

)