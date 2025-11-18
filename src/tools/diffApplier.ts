import { promises as fs } from "node:fs";
import path from "node:path";
import { applyPatch, parsePatch, type ParsedDiff } from "diff";
import { resolveWorkingDirectory } from "./config.js";

export interface ApplyDiffResult {
  updatedFiles: string[];
  failedFiles: Array<{ file: string; error: string }>;
}

/**
 * Applies a unified diff string to files within the given working directory.
 */
export const applyDiffText = async (
  diffText: string,
  cwd?: string,
): Promise<ApplyDiffResult> => {
  const baseDir = resolveWorkingDirectory(cwd);
  const patches = parseDiff(diffText);
  const updatedFiles: string[] = [];
  const failedFiles: Array<{ file: string; error: string }> = [];

  for (const patch of patches) {
    if (!patch.newFileName && !patch.oldFileName) {
      continue;
    }
    const targetPath = (patch.newFileName ?? patch.oldFileName)!
      .replace(/^b\//, "")
      .replace(/^a\//, "");
    const absolutePath = path.resolve(baseDir, targetPath);

    try {
      const original = await safeReadFile(absolutePath);
      const patched = applyPatch(original, patch);
      if (patched === false) {
        throw new Error("Patch kon niet worden toegepast.");
      }
      await fs.mkdir(path.dirname(absolutePath), { recursive: true });
      await fs.writeFile(absolutePath, patched, "utf-8");
      updatedFiles.push(targetPath);
    } catch (error) {
      failedFiles.push({
        file: targetPath,
        error: (error as Error).message,
      });
    }
  }

  return { updatedFiles, failedFiles };
};

const parseDiff = (diffText: string): ParsedDiff[] => parsePatch(diffText);

const safeReadFile = async (absolute: string): Promise<string> => {
  try {
    return await fs.readFile(absolute, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return "";
    }
    throw error;
  }
};
