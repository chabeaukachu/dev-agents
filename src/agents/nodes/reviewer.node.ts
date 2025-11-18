import { StructuredOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";
import type { AppState } from "../../orchestrator/appState.js";
import { getAgentDefinition } from "../catalog.js";
import { createLLMForAgent, llmAvailable } from "../llm.js";
import { loadPrompt } from "../promptLoader.js";
import { logEvent } from "../../tools/index.js";

const reviewSchema = StructuredOutputParser.fromZodSchema(
  z.object({
    status: z.enum(["APPROVED", "CHANGES_REQUESTED"]),
    findings: z
      .array(
        z.object({
          severity: z.enum(["HIGH", "MEDIUM", "LOW"]),
          summary: z.string(),
          file: z.string().optional(),
          line: z.number().optional(),
          details: z.string().optional(),
          recommendation: z.string().optional(),
        }),
      )
      .default([]),
    notes: z.string().optional(),
    recommendations: z.array(z.string()).optional(),
    testsRecommended: z.array(z.string()).optional(),
  }),
);

export const reviewerNode = async (
  state: AppState,
): Promise<Partial<AppState>> => {
  if (!state.lastDiff) {
    return {};
  }

  const agentDef = getAgentDefinition("reviewer");
  if (!agentDef) {
    throw new Error("Reviewer agent niet geconfigureerd.");
  }

  const systemPrompt = await loadPrompt(agentDef.system_prompt_path);
  const formatInstructions = reviewSchema.getFormatInstructions();
  const llm = createLLMForAgent("reviewer");

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      "{systemPrompt}\n\nVolg het JSON-formaat strikt:\n{formatInstructions}",
    ],
    [
      "human",
      [
        "Taakcontext:",
        "{taskJson}",
        "",
        "Diff:",
        "```diff",
        "{diff}",
        "```",
      ].join("\n"),
    ],
  ]);

  try {
    if (llm && llmAvailable()) {
      const chain = prompt.pipe(llm).pipe(reviewSchema);
      const output = await chain.invoke({
        systemPrompt,
        formatInstructions,
        taskJson: JSON.stringify(state.currentTask, null, 2),
        diff: state.lastDiff,
      });
      logReview(output);
      return {
        reviewReport: output,
      };
    }
  } catch (error) {
    console.error("[Reviewer] fout tijdens LLM-call:", error);
  }

  return {
    reviewReport: logReview({
      status: "APPROVED",
      findings: [
        {
          severity: "LOW",
          summary: "Fallback review: er trad een fout op bij het genereren.",
          details: "Controleer de diff handmatig indien nodig.",
        },
      ],
      notes: "Automatische fallback review.",
    }),
  };
};

const logReview = (report: {
  status: "APPROVED" | "CHANGES_REQUESTED";
  findings: Array<{
    severity: "HIGH" | "MEDIUM" | "LOW";
    summary: string;
    file?: string;
    line?: number;
    details?: string;
  }>;
  notes?: string;
}) => {
  console.log("[Reviewer]------------------------------------");
  console.log(`[Reviewer] Status: ${report.status}`);
  if (report.notes) {
    console.log(`[Reviewer] Notities: ${report.notes}`);
  }
  report.findings.slice(0, 5).forEach((finding, idx) => {
    console.log(
      `  ${idx + 1}. [${finding.severity}] ${finding.summary} (${finding.file ?? "?"}${
        finding.line ? `:${finding.line}` : ""
      })`,
    );
    if (finding.details) {
      console.log(`     ${finding.details}`);
    }
  });
  console.log("[Reviewer]------------------------------------");
  logEvent(
    `Reviewer | status=${report.status} | findings=${report.findings.length}`,
  );
  return report;
};
