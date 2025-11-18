import { ChatOpenAI } from "@langchain/openai";
import { getAgentDefinition, type ReasoningEffort } from "./catalog.js";
import { logEvent } from "../tools/index.js";

const hasApiKey = Boolean(process.env.OPENAI_API_KEY);
const defaultModel = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";

const normalizeModel = (modelName?: string) => {
  if (!modelName) return defaultModel;
  const aliasMap: Record<string, string> = {
    "gpt-4o": "gpt-4o",
    "gpt-4o-mini": "gpt-4o-mini",
    "gpt-4.1": "gpt-4.1",
    "gpt-4.1-mini": "gpt-4.1-mini",
    "gpt-5.1": "gpt-5.1",
    "gpt-5.1-chat-latest": "gpt-5.1-chat-latest",
    "gpt-5.1-codex": "gpt-5.1-codex",
    "gpt-5.1-codex-mini": "gpt-5.1-codex-mini",
  };
  return aliasMap[modelName] ?? modelName;
};

const buildReasoningKwargs = (effort?: ReasoningEffort) => {
  if (!effort) return undefined;
  return {
    reasoning: {
      effort,
    },
  };
};

export const createLLMForAgent = (agentName: string) => {
  if (!hasApiKey) {
    return null;
  }

  const agentConfig = getAgentDefinition(agentName);
  const modelName = normalizeModel(agentConfig?.model);
  const reasoningEffort =
    (agentConfig?.reasoningEffort as ReasoningEffort | undefined) ||
    (process.env.OPENAI_REASONING_EFFORT_DEFAULT as ReasoningEffort | undefined);
  const reasoningKwargs = buildReasoningKwargs(reasoningEffort);
  const logMessage = `[LLM] agent=${agentName} | model=${modelName} | reasoning=${
    reasoningEffort ?? "auto"
  }`;
  console.log(logMessage);
  void logEvent(logMessage);

  return new ChatOpenAI({
    model: modelName,
    temperature: agentName === "planner" ? 0.2 : 0.1,
    ...(reasoningKwargs ? { modelKwargs: reasoningKwargs } : {}),
  });
};

export const llmAvailable = () => hasApiKey;
