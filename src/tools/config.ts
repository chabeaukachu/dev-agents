import { readFileSync } from "node:fs";
import path from "node:path";

const catalogPath = path.resolve("config/agents.catalog.json");
const catalog = JSON.parse(readFileSync(catalogPath, "utf-8")) as {
  defaults?: {
    workingDirectory?: string;
  };
};

export interface RuntimeConfig {
  defaultWorkingDirectory: string;
}

const envOverride = process.env.DEV_AGENTS_DEFAULT_CWD;

export const runtimeConfig: RuntimeConfig = {
  defaultWorkingDirectory:
    envOverride || catalog.defaults?.workingDirectory || process.cwd(),
};

export const resolveWorkingDirectory = (cwd?: string): string => {
  const base = runtimeConfig.defaultWorkingDirectory;
  if (!cwd) {
    return base;
  }

  // If cwd is absolute assume user knows what they are doing; otherwise resolve from base.
  return path.isAbsolute(cwd) ? cwd : path.join(base, cwd);
};
