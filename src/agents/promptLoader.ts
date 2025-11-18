import { promises as fs } from "node:fs";
import path from "node:path";

const promptCache = new Map<string, string>();

/**
 * Reads and memoizes prompt files referenced in the agent catalog.
 */
export const loadPrompt = async (relativePath: string): Promise<string> => {
  if (promptCache.has(relativePath)) {
    return promptCache.get(relativePath)!;
  }

  const absolutePath = path.resolve(process.cwd(), relativePath);
  const content = await fs.readFile(absolutePath, "utf-8");
  promptCache.set(relativePath, content);
  return content;
};
