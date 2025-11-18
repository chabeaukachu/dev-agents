import { promises as fs, type Dirent } from "node:fs";
import path from "node:path";

const MAX_PREVIEW_CHARS = 4000;

export const buildFilesContext = async (
  workingDirectory: string,
  files: string[],
): Promise<string> => {
  if (!files || files.length === 0) {
    return "Geen specifieke bestanden opgegeven.";
  }

  const contexts = await Promise.all(
    files.map(async (filePath) => {
      try {
        const absolute = path.resolve(workingDirectory, filePath);
        const content = await fs.readFile(absolute, "utf-8");
        const truncated =
          content.length > MAX_PREVIEW_CHARS
            ? `${content.slice(0, MAX_PREVIEW_CHARS)}\n... [truncated]`
            : content;
        return `### ${filePath}\n${truncated}`;
      } catch (error) {
        return `### ${filePath}\n[Kon bestand niet lezen: ${(error as Error).message}]`;
      }
    }),
  );

  return contexts.join("\n\n");
};

const walkDir = async (
  baseDir: string,
  dir: string,
  depth: number,
  maxEntries: number,
  acc: string[],
) => {
  if (depth < 0 || acc.length >= maxEntries) return;
  let entries: Dirent[] = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (acc.length >= maxEntries) break;
    const absolute = path.join(dir, entry.name);
    const relative = path.relative(baseDir, absolute) || ".";
    acc.push(entry.isDirectory() ? `${relative}/` : relative);
    if (entry.isDirectory()) {
      await walkDir(baseDir, absolute, depth - 1, maxEntries, acc);
    }
  }
};

export const summarizeProjectStructure = async (
  workingDirectory: string,
  depth = 2,
  maxEntries = 200,
): Promise<string> => {
  const baseDir = path.resolve(workingDirectory);
  const acc: string[] = [];
  await walkDir(baseDir, baseDir, depth, maxEntries, acc);
  if (acc.length === 0) {
    return "(Geen bestanden gevonden of toegang geweigerd)";
  }
  const trimmed =
    acc.length > maxEntries ? acc.slice(0, maxEntries).concat("...") : acc;
  return trimmed.join("\n");
};
