import { readFileSync } from "node:fs";
import path from "node:path";

export type ReasoningEffort = "none" | "minimal" | "low" | "medium" | "high";

export interface AgentDefinition {
  name: string;
  role: string;
  description?: string;
  model?: string;
  reasoningEffort?: ReasoningEffort;
  tools?: string[];
  autonomy_level?: string;
  system_prompt_path: string;
}

interface CatalogFile {
  defaults?: {
    workingDirectory?: string;
    tooling?: Record<string, unknown>;
  };
  agents: AgentDefinition[];
}

const catalogPath = path.resolve("config/agents.catalog.json");
const catalogData = JSON.parse(readFileSync(catalogPath, "utf-8")) as CatalogFile;
const agentMap = new Map<string, AgentDefinition>();

for (const agent of catalogData.agents ?? []) {
  agentMap.set(agent.name, agent);
}

export const getAgentDefinition = (name: string): AgentDefinition | undefined =>
  agentMap.get(name);

export const getDefaultWorkingDirectory = (): string =>
  catalogData.defaults?.workingDirectory || process.cwd();
