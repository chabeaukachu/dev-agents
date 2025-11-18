import type { AppState } from "../../orchestrator/appState.js";
import { getAgentDefinition, getDefaultWorkingDirectory } from "../catalog.js";
import { createLLMForAgent, llmAvailable } from "../llm.js";
import { loadPrompt } from "../promptLoader.js";
import { logEvent } from "../../tools/index.js";
import { buildFilesContext } from "../utils/files.js";
import { StructuredOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";

const docsSchema = StructuredOutputParser.fromZodSchema(
  z.object({
    summary: z.string(),
    diff: z
      .string()
      .describe("Unified diff met alleen doc/comment wijzigingen."),
    notes: z.string().optional(),
    docsNeeded: z.boolean().default(true),
    filesMentioned: z.array(z.string()).optional(),
  }),
);

export const docsNode = async (
  state: AppState,
): Promise<Partial<AppState>> => {
  if (!state.reviewReport || state.reviewReport.status !== "APPROVED") {
    return {};
  }

  const agentDef = getAgentDefinition("docs");
  if (!agentDef) {
    throw new Error("Docs agent niet geconfigureerd.");
  }

  const workingDirectory =
    (state.metadata?.workingDirectory as string | undefined) ||
    getDefaultWorkingDirectory();

  const docFiles = determineDocFiles(state);

  const filesContext = await buildFilesContext(workingDirectory, docFiles);

  const llm = createLLMForAgent("docs");
  const promptTemplate = await loadPrompt(agentDef.system_prompt_path);
  const formatInstructions = docsSchema.getFormatInstructions();
  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      "{systemPrompt}\n\nVolg dit formaat strikt:\n{formatInstructions}",
    ],
    [
      "human",
      [
        "Context (plan + taak):",
        "{taskJson}",
        "",
        "Laatste diff:",
        "```diff",
        "{diff}",
        "```",
        "\nBestandscontext:",
        "{filesContext}",
      ].join("\n"),
    ],
  ]);

  try {
    if (llm && llmAvailable()) {
      const chain = prompt.pipe(llm).pipe(docsSchema);
      const output = await chain.invoke({
        systemPrompt: promptTemplate,
        formatInstructions,
        taskJson: JSON.stringify(state.currentTask, null, 2),
        diff: state.lastDiff ?? "",
        filesContext,
      });
      logDocs(output.summary);
      const diffText = output.diff?.trim() ?? "";
      const needsApproval = diffText.length > 0 && output.docsNeeded !== false;
      return {
        metadata: {
          ...(state.metadata ?? {}),
          docsSummary: output.summary,
          docsDiff: output.diff,
          docsNeedsApproval: needsApproval,
          docsFiles: output.filesMentioned ?? docFiles,
          docsNotes: output.notes,
        },
        approvals: needsApproval
          ? {
              ...state.approvals,
              docsApproved: false,
            }
          : {
              ...state.approvals,
              docsApproved: true,
            },
      };
    }
  } catch (error) {
    console.error("[Docs] fout tijdens LLM-call:", error);
  }

  return {
    metadata: {
      ...(state.metadata ?? {}),
      docsSummary: "Docs fallback: geen wijzigingen toegepast.",
      docsDiff: "",
      docsNeedsApproval: false,
    },
    approvals: {
      ...state.approvals,
      docsApproved: true,
    },
  };
};

const determineDocFiles = (state: AppState): string[] => {
  const fromDiff = (state.metadata?.lastAppliedFiles as string[] | undefined) ?? [];
  const fromTask = state.currentTask?.files ?? [];
  const docsHintFiles = (state.metadata?.docsFiles as string[] | undefined) ?? [];
  return Array.from(new Set([...fromDiff, ...fromTask, ...docsHintFiles].filter(Boolean)));
};

const logDocs = (summary: string) => {
  console.log("[Docs]-----------------------------------------");
  console.log(`[Docs] Samenvatting: ${summary}`);
  console.log("[Docs]-----------------------------------------");
  logEvent(`Docs | summary=${summary}`);
};
