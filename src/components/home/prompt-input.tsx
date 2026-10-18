"use client";

import { useState } from "react";
import { ArrowUp, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  getRandomPromptTemplate,
  promptTemplateCategories,
} from "@/components/home/prompt-template";

/**
 * Main prompt composer on the home page.
 *
 * Lets the user type (or pick a template/random idea for) a build prompt and
 * submit it. Project creation is not connected yet, so submit clearly reports
 * that state instead of silently dropping the prompt. Enter submits and Shift+Enter
 * inserts a new line.
 */
export function PromptInput() {
  const [prompt, setPrompt] = useState("");
  const [submitMessage, setSubmitMessage] = useState("");
  const isPending = false;

  function handleSubmit() {
    if (!prompt.trim() || isPending) return;

    // The project creation endpoint/workspace route is not part of this app yet.
    setSubmitMessage("Project creation is not available yet. Your prompt is still here.");
  }

  /**
   * Replace the textarea contents with a chosen template prompt.
   *
   * @param nextPrompt - The template prompt text to load into the input.
   */
  function applySuggestion(nextPrompt: string) {
    setPrompt(nextPrompt);
    setSubmitMessage("");
  }

  /**
   * Load a random template prompt into the input ("Random idea").
   */
  function shuffleSuggestions() {
    setPrompt(getRandomPromptTemplate().prompt);
    setSubmitMessage("");
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <InputGroup className="h-auto min-h-32 flex-col rounded-2xl border-border/60 bg-card/50 shadow-sm backdrop-blur-sm has-[>textarea]:h-auto">
        <InputGroupTextarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Ask chai0 to build..."
          rows={4}
          disabled={isPending}
          className="min-h-24 px-4 pt-4 text-sm"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              handleSubmit();
            }
          }}
        />
        <InputGroupAddon
          align="block-end"
          className="w-full justify-between border-t border-border/50 px-3 py-2"
        >
          <InputGroupText className="rounded-full border border-border/60 bg-background px-3 py-1.5">
            Sudh0 Max
          </InputGroupText>
          <InputGroupButton
            size="icon-sm"
            variant="default"
            onClick={handleSubmit}
            disabled={!prompt.trim() || isPending}
            aria-label="Submit prompt"
          >
            <ArrowUp aria-hidden="true" className="size-4" />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>

      {submitMessage && (
        <p role="status" className="-mt-4 text-sm text-muted-foreground">
          {submitMessage}
        </p>
      )}

      <div className="flex w-full flex-col gap-5 text-left">
        {promptTemplateCategories.map((category) => (
          <div key={category.name} className="flex flex-col gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {category.name}
            </p>
            <div className="flex flex-wrap gap-2">
              {category.templates.map(({ label, icon: Icon, prompt: templatePrompt }) => (
                <Button
                  key={label}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  disabled={isPending}
                  onClick={() => applySuggestion(templatePrompt)}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                </Button>
              ))}
            </div>
          </div>
        ))}

        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full text-muted-foreground"
            disabled={isPending}
            onClick={shuffleSuggestions}
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Random idea
          </Button>
        </div>
      </div>
    </div>
  );
}
