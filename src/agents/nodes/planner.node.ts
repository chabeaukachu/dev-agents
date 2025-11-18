import { StructuredOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";
import type { AppState, Plan, TaskProgress } from "../../orchestrator/appState.js";
import { getAgentDefinition, getDefaultWorkingDirectory } from "../catalog.js";
import { createLLMForAgent, llmAvailable } from "../llm.js";
import { loadPrompt } from "../promptLoader.js";
import { summarizeProjectStructure } from "../utils/files.js";

const plannerSchema = z.object({
  goals: z.array(z.string()).min(1),
  assumptions: z.array(z.string()).optional(),
  openQuestions: z.array(z.string()).optional(),
  metadata: z
    .object({
      lintCommand: z.string().optional(),
      docsRequired: z.boolean().optional(),
      riskNotes: z.array(z.string()).optional(),
    })
    .optional(),
  tasks: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        description: z.string(),
        files: z.array(z.string()).optional(),
        tools: z.array(z.string()).optional(),
        acceptance: z.string().optional(),
        dependencies: z.array(z.string()).optional(),
        notes: z.array(z.string()).optional(),
      }),
    )
    .min(1),
});

export const plannerNode = async (
  state: AppState,
): Promise<Partial<AppState>> => {
  if (state.plan) {
    return {};
  }

  const agentDef = getAgentDefinition("planner");
  if (!agentDef) {
    throw new Error("Planner agent niet geconfigureerd in catalogus.");
  }

  const llm = createLLMForAgent("planner");
  const parser = StructuredOutputParser.fromZodSchema(plannerSchema);
  const formatInstructions = parser.getFormatInstructions();
  const systemPrompt = await loadPrompt(agentDef.system_prompt_path);

  const workingDirectory =
    (state.metadata?.workingDirectory as string | undefined) ||
    getDefaultWorkingDirectory();
  const projectStructure = await summarizeProjectStructure(
    workingDirectory,
    2,
    200,
  );

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      "{systemPrompt}\n\nVolg het formaat strikt:\n{formatInstructions}",
    ],
    [
      "human",
      [
        "Gebruikersverzoek:",
        "{userRequest}",
        "",
        "AGENTS.md context:",
        "{agentsManifest}",
        "",
        "Eerder bekende informatie of blockers:",
        "{context}",
        "",
        "Projectstructuur (top-level):",
        "{projectStructure}",
      ].join("\n"),
    ],
  ]);

  let plan: Plan;
  try {
    if (llm && llmAvailable()) {
      const chain = prompt.pipe(llm).pipe(parser);
      const result = await chain.invoke({
        systemPrompt,
        formatInstructions,
        userRequest: state.userRequest,
        agentsManifest: state.agentsManifest ?? "",
        context: JSON.stringify(state.metadata ?? {}, null, 2),
        projectStructure,
      });
      plan = result as Plan;
    } else {
      plan = fallbackPlan(state.userRequest);
    }
  } catch (error) {
    console.error("[Planner] fout tijdens LLM-call:", error);
    plan = fallbackPlan(state.userRequest);
  }

  const currentTask = plan.tasks[0]
    ? mapTask(plan.tasks[0])
    : null;
  return {
    plan,
    currentTask,
    approvals: {
      ...state.approvals,
      planApproved: false,
    },
    metadata: {
      ...(state.metadata ?? {}),
      lastPlannerRun: new Date().toISOString(),
      lintCommand: plan.metadata?.lintCommand ?? state.metadata?.lintCommand,
      docsRequired:
        plan.metadata?.docsRequired ?? state.metadata?.docsRequired,
      plannerOpenQuestions: plan.openQuestions,
      plannerRiskNotes: plan.metadata?.riskNotes,
    },
  };
};

const mapTask = (task: Plan["tasks"][number]): TaskProgress => ({
  ...task,
  status: "pending",
});

const fallbackPlan = (userRequest: string): Plan => ({
  goals: [userRequest],
  openQuestions: [
    "Welke bestanden moeten precies worden aangepast?",
    "Zijn er lint of test vereisten voor deze wijziging?",
  ],
  metadata: {
    docsRequired: userRequest.toLowerCase().includes("doc"),
  },
  tasks: [
    {
      id: "task-1",
      title: "Werk README bij",
      description:
        "Pas README.md aan zodat de beschreven wijziging zichtbaar is.",
      files: ["README.md"],
      tools: ["filesystem_read", "filesystem_write"],
      acceptance: "README bevat de gevraagde beschrijving.",
      notes: ["Controleer bestaande secties voor consistente toon"],
    },
  ],
});
