import type { AppState, TestResults } from "../../orchestrator/appState.js";
import { logEvent, runShellTool } from "../../tools/index.js";
import { getDefaultWorkingDirectory } from "../catalog.js";

const truncate = (input: string, len = 800) =>
  input.length > len ? `${input.slice(0, len)}…` : input;

export const testerNode = async (
  state: AppState,
): Promise<Partial<AppState>> => {
  const workingDirectory =
    (state.metadata?.workingDirectory as string | undefined) ||
    getDefaultWorkingDirectory();

  const lintCommand = state.metadata?.lintCommand as string | undefined;
  const lintResult = lintCommand
    ? await runShellCommand(lintCommand, workingDirectory, "lint")
    : undefined;
  if (lintResult && lintResult.test_status !== "PASS") {
    return {
      testResults: {
        ...lintResult,
        lint: {
          command: lintCommand!,
          status: lintResult.test_status === "ERROR" ? "FAIL" : lintResult.test_status,
          stdout: lintResult.stdout,
          stderr: lintResult.stderr,
        },
      },
      reviewReport: null,
    };
  }

  const command =
    (state.metadata?.testCommand as string | undefined) || "npm test";

  const testResults = await runShellCommand(command, workingDirectory, "test");
  return {
    testResults: lintResult
      ? {
          ...testResults,
          lint: {
            command: lintCommand!,
            status: lintResult.test_status === "ERROR" ? "FAIL" : lintResult.test_status,
            stdout: lintResult.stdout,
            stderr: lintResult.stderr,
          },
        }
      : testResults,
    reviewReport: null,
  };
};

const safeParse = (raw: string) => {
  try {
    return JSON.parse(raw);
  } catch (error) {
    return { status: "ERROR", stderr: `Parse error: ${(error as Error).message}` };
  }
};

const runShellCommand = async (
  command: string,
  cwd: string,
  label: "test" | "lint",
) => {
  const rawResult = await runShellTool.invoke({ command, cwd });
  const parsed = safeParse(rawResult);
  const testResults: TestResults = {
    command,
    test_status:
      parsed?.status === "SUCCESS"
        ? "PASS"
        : parsed?.status === "ERROR"
          ? "ERROR"
          : "FAIL",
    stdout: parsed?.stdout ?? "",
    stderr: parsed?.stderr ?? parsed?.error ?? "",
  };
  logTestSummary(testResults);
  return testResults;
};

const logTestSummary = (results: TestResults) => {
  console.log("[Tester]----------------------------------------");
  console.log(`[Tester] Command: ${results.command}`);
  console.log(`[Tester] Status: ${results.test_status}`);
  if (results.stderr?.trim()) {
    console.log(`[Tester] STDERR:\n${truncate(results.stderr.trim())}`);
  }
  if (results.stdout?.trim()) {
    console.log(`[Tester] STDOUT:\n${truncate(results.stdout.trim())}`);
  }
  console.log("[Tester]----------------------------------------");
  logEvent(
    `Tester | cmd=${results.command} | status=${results.test_status} | stderr=${truncate(
      results.stderr,
      200,
    )}`,
  );
};
