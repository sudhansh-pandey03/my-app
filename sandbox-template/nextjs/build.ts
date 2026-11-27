import { Template, defaultBuildLogger } from "e2b";
import { template as nextJSTemplate } from "./template";
import dotenv from "dotenv";

dotenv.config({ path: "../../.env" });

async function main() {
  await Template.build(nextJSTemplate, {
    alias: "suddho-build",
    cpuCount: 4,
    memoryMB: 4096,
    onBuildLogs: defaultBuildLogger(),
  });

  console.log("Template built successfully!");
}

main();