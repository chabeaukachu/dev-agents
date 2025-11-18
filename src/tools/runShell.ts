import { execSync } from "node:child_process";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { resolveWorkingDirectory } from "./config.js";

export const runShellTool = new DynamicStructuredTool({
  name: "run_shell_command",
  description:
    "Voert een enkel shell-commando uit (niet-interactief) binnen de opgegeven werkdirectory.",
  schema: z.object({
    command: z.string().describe("Het exacte commando, bijv. `npm test`."),
    cwd: z
      .string()
      .optional()
      .describe("Optionele override voor de werkdirectory.")
  }),
  func: async ({ command, cwd }) => {
    const workingDir = resolveWorkingDirectory(cwd);
    try {
      const stdout = execSync(command, {
        cwd: workingDir,
        encoding: "utf-8",
        stdio: ["ignore", "pipe", "pipe"],
        env: process.env,
        timeout: 120000,
      });
      return JSON.stringify(
        {
          command,
          cwd: workingDir,
          status: "SUCCESS",
          stdout,
          stderr: "",
        },
        null,
        2,
      );
    } catch (error) {
      const err = error as any;
      return JSON.stringify(
        {
          command,
          cwd: workingDir,
          status: "ERROR",
          stdout: err.stdout?.toString() ?? "",
          stderr: err.stderr?.toString() ?? err.message,
        },
        null,
        2,
      );
    }
  },
});
