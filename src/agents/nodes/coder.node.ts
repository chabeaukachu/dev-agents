import { StructuredOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";
import type { AppState } from "../../orchestrator/appState.js";
import { getAgentDefinition, getDefaultWorkingDirectory } from "../catalog.js";
import { createLLMForAgent, llmAvailable } from "../llm.js";
import { loadPrompt } from "../promptLoader.js";
import { buildFilesContext } from "../utils/files.js";

const coderSchema = z.object({
  summary: z.string(),
  approach: z.string().optional(),
  diff: z.string(),
  status: z.enum(["success", "blocked"]).default("success"),
  notes: z.string().optional(),
  touchedFiles: z.array(z.string()).optional(),
  lintHint: z.string().optional(),
  docsHint: z.string().optional(),
  blockers: z.array(z.string()).optional(),
});
type CoderOutput = z.infer<typeof coderSchema>;

export const coderNode = async (
  state: AppState,
): Promise<Partial<AppState>> => {
  if (!state.currentTask) {
    return {};
  }

  const agentDef = getAgentDefinition("coder");
  if (!agentDef) {
    throw new Error("Coder agent niet geconfigureerd in catalogus.");
  }

  const workingDirectory =
    (state.metadata?.workingDirectory as string | undefined) ||
    getDefaultWorkingDirectory();
  const llm = createLLMForAgent("coder");
  const parser = StructuredOutputParser.fromZodSchema(coderSchema);
  const formatInstructions = parser.getFormatInstructions();
  const systemPrompt = await loadPrompt(agentDef.system_prompt_path);
  const filesContext = await buildFilesContext(
    workingDirectory,
    state.currentTask.files ?? [],
  );

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      "{systemPrompt}\n\nVolg dit formaat strikt:\n{formatInstructions}",
    ],
    [
      "human",
      [
        "Huidige taak:",
        "{taskJson}",
        "",
        "AGENTS.md richtlijnen:",
        "{agentsManifest}",
        "",
        "Bestandscontext:",
        "{filesContext}",
      ].join("\n"),
    ],
  ]);

  let output: CoderOutput = fallbackDiff(state.currentTask);

  try {
    if (llm && llmAvailable()) {
      const chain = prompt.pipe(llm).pipe(parser);
      output = await chain.invoke({
        systemPrompt,
        formatInstructions,
        taskJson: JSON.stringify(state.currentTask, null, 2),
        agentsManifest: state.agentsManifest ?? "",
        filesContext,
      });
    }
  } catch (error) {
    console.error("[Coder] fout tijdens LLM-call:", error);
  }

  const diffText = output.diff?.trim() ?? "";
  const hasDiff = diffText.length > 0;
  const touchedFiles = dedupeFiles(
    output?.touchedFiles?.length
      ? output.touchedFiles
      : hasDiff
        ? extractFilesFromDiff(output.diff)
        : undefined,
  );
  const docsHint =
    output?.docsHint ??
    (state.metadata?.docsRequired ? "Docs nodig volgens planner" : undefined);
  const docsRequired = docsHint
    ? docsHint.toLowerCase().includes("doc")
    : state.metadata?.docsRequired ?? false;
  const lintCommandHint =
    output?.lintHint ??
    (state.currentTask?.tools?.includes("lint") ? "npm run lint:check" : undefined);

  return {
    lastDiff: hasDiff ? output.diff : null,
    currentTask: {
      ...state.currentTask,
      status: output.status === "success" ? "done" : "blocked",
      progressNotes: output.notes,
    },
    testResults: null,
    reviewReport: null,
    metadata: {
      ...(state.metadata ?? {}),
      lastCoderSummary: output.summary,
      lintCommand: lintCommandHint ?? state.metadata?.lintCommand,
      docsRequired,
      docsHint,
      coderTouchedFiles: touchedFiles,
      coderBlockers: output.blockers,
    },
    approvals: {
      ...state.approvals,
      diffApproved: false,
      docsApproved: false,
      reviewAcknowledged: false,
    },
  };
};

const fallbackDiff = (task: AppState["currentTask"]): z.infer<typeof coderSchema> => {
  const targetFile = task?.files?.[0] ?? "README.md";
  const title = task?.title ?? "de aangewezen taak";
  return {
    summary: `Geen LLM-output beschikbaar voor ${title}; taak geblokkeerd.`,
    approach:
      "LLM-call faalde of leverde geen diff. Vraag om context of probeer later opnieuw.",
    diff: "",
    status: "blocked" as const,
    touchedFiles: [targetFile],
    notes: "Geen LLM-output beschikbaar; diff niet aangemaakt.",
    lintHint: undefined,
    docsHint: undefined,
    blockers: ["LLM niet beschikbaar of onvoldoende context"],
  };
};

const extractFilesFromDiff = (diff: string): string[] => {
  const files = new Set<string>();
  const lines = diff.split("\n");
  for (const line of lines) {
    if (line.startsWith("--- a/")) {
      files.add(line.replace("--- a/", "").trim());
    } else if (line.startsWith("+++ b/")) {
      files.add(line.replace("+++ b/", "").trim());
    }
  }
  return Array.from(files).filter(Boolean);
};

const dedupeFiles = (files?: string[]): string[] | undefined => {
  if (!files || files.length === 0) return undefined;
  return Array.from(new Set(files));
};
