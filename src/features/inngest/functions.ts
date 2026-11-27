// src/inngest/functions.ts
import Sandbox from "e2b";
import { inngest } from "./client";
import { prisma } from "@/lib/db";
import { MessageRole } from "@/generated/prisma/enums";

import {createState, gemini,createAgent, createTool} from "@inngest/agent-kit"
import { PROMPT } from "@/lib/prompt";
// import { PROMPT } from "@/lib/prompt";
import { agentDescription } from "../projects/lib/description";
import{z} from "zod"
import { connectSandbox } from "./utils";
import { buffer, buffer } from "stream/consumers";

export  interface codeAgentState {
  sandboxId: string ;
  summary: string ;
  files:Record<string, string>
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
)

export const codeAgentFunction = inngest.createFunction(
  { id: "code-agent", triggers: { event: "code-agent/run" } },
  async ({ event, step }) => {
    const sandboxId = await step.run("get-sandbox-id", async () => {
      const sandbox = await Sandbox.create({
        template: "u30ikelir46un71uyko2"
      });

      return sandbox.sandboxId;
    })

  const previousMessage = await  step.run("get-previous-message", async()=>{
const message =  await prisma.message.findMany({
  
   where :{
    projectId: event.data.projectId 
   },

   orderBy :{
    createdAt : "asc"
   }

})

return message.map((message)=>({
  type : "text" as const, 

  role:
  message.role === MessageRole.ASSISTANT 
  ? ("assistant" as const)
  : ("user" as const)
  , content : message.content,

  }))

  })

  const state =   createState<codeAgentState>(
    {sandboxId, summary:"",files:{}},
    {messages: previousMessage}
  )

  const geminiModel= gemini({
    model: "gemini-2.5-flash",
    state,
    defaulteParameters: {
    geminiConfig: {
      temperature: 0.2,
      maxOutputTokens:8192,
      thinkingConfig:{thinkingbudget:0}
    }
  }
} as Parameters<typeof gemini>[0]   
)

const aiAgent =  createAgent({
  name: "code-agent",
 description: agentDescription,
  system: PROMPT,
  model: geminiModel,
  tools :[

    createTool({
      name:"terminal",
      description:"A terminal tool that allows you to run shell commands in the sandbox environment. Use this tool to execute commands, install dependencies, and manage files within the sandbox.",
      parameters: z.object({command:z.string()}),
      handler:async({command},{step:toolstep,network})=>{
        const buffer= {stdout:"",stderr:""}

        try{
          const sandbox=await connectSandbox(network!.state.data.sandboxId)
          const result = await sandbox.commands.run(command ,
            {onStdout(data){
                  buffer.stdout += data
            },
            onStderr(data){
                buffer.stderr += data
            }}
          )
          return result.stdout
          
        }
        catch(error){
              return `commandfailed ${error}\nstdout:${buffer.stdout}\nstderr:${buffer.stderr}`
        }

    }

    })
  ]

  
    
  })

})

  }
)
