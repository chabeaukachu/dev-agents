import { promises as fs } from "node:fs";
import path from "node:path";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { resolveWorkingDirectory } from "./config.js";

const securePath = (cwd: string, filePath: string): string => {
  const base = path.resolve(cwd);
  const target = path.resolve(base, filePath);
  if (!target.startsWith(base)) {
    throw new Error(`Security Error: attempted path traversal outside ${base}`);
  }
  return target;
};

export const filesystemReadTool = new DynamicStructuredTool({
  name: "filesystem_read",
  description: "Lees de volledige inhoud van een bestand relatief aan de werkdirectory.",
  schema: z.object({
    file_path: z.string().describe("Relatief pad zoals 'src/index.ts'."),
    cwd: z
      .string()
      .optional()
      .describe("Optionele override voor de werkdirectory.")
  }),
  func: async ({ file_path, cwd }) => {
    const baseDir = resolveWorkingDirectory(cwd);
    const absolute = securePath(baseDir, file_path);
    return fs.readFile(absolute, "utf-8");
  },
});

export const filesystemWriteTool = new DynamicStructuredTool({
  name: "filesystem_write",
  description:
    "Schrijf volledige bestandsinhoud naar een pad relatief aan de werkdirectory.",
  schema: z.object({
    file_path: z.string().describe("Relatief pad zoals 'src/index.ts'."),
    content: z.string().describe("Volledige, nieuwe inhoud van het bestand."),
    cwd: z
      .string()
      .optional()
      .describe("Optionele override voor de werkdirectory."),
  }),
  func: async ({ file_path, content, cwd }) => {
    const baseDir = resolveWorkingDirectory(cwd);
    const absolute = securePath(baseDir, file_path);
    await fs.mkdir(path.dirname(absolute), { recursive: true });
    await fs.writeFile(absolute, content, "utf-8");
    return `File ${file_path} written`;
  },
});

const listDirectory = async (
  dir: string,
  depth: number,
  maxEntries: number,
  prefix = "",
  acc: string[] = [],
): Promise<string[]> => {
  if (depth < 0 || acc.length >= maxEntries) {
    return acc;
  }
  const entries = await fs.readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (acc.length >= maxEntries) break;
    const entryLabel = `${prefix}${entry.name}${entry.isDirectory() ? "/" : ""}`;
    acc.push(entryLabel);
    if (entry.isDirectory()) {
      await listDirectory(
        path.join(dir, entry.name),
        depth - 1,
        maxEntries,
        `${prefix}${entry.name}/`,
        acc,
      );
    }
  }
  return acc;
};

export const filesystemListTool = new DynamicStructuredTool({
  name: "filesystem_list",
  description: "Lijst bestanden/directories binnen een pad tot een maximale diepte.",
  schema: z.object({
    path: z.string().default("."),
    depth: z.number().int().min(1).max(5).default(2),
    max_entries: z.number().int().min(1).max(500).default(200),
    cwd: z.string().optional(),
  }),
  func: async ({ path: dirPath, depth, max_entries, cwd }) => {
    const baseDir = resolveWorkingDirectory(cwd);
    const absolute = securePath(baseDir, dirPath);
    try {
      const entries = await listDirectory(absolute, depth, max_entries);
      if (entries.length === 0) {
        return "(Geen bestanden gevonden of toegang geweigerd)";
      }
      return entries.join("\n");
    } catch (error) {
      return `Kon directory niet lezen: ${(error as Error).message}`;
    }
  },
});

const collectFiles = async (
  dir: string,
  depth: number,
  maxFiles: number,
  acc: string[],
) => {
  if (depth < 0 || acc.length >= maxFiles) return;
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (acc.length >= maxFiles) break;
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await collectFiles(absolute, depth - 1, maxFiles, acc);
    } else {
      acc.push(absolute);
    }
  }
};

export const filesystemSearchTool = new DynamicStructuredTool({
  name: "filesystem_search",
  description: "Zoekt naar tekst in bestanden binnen de werkdirectory.",
  schema: z.object({
    query: z.string().min(1),
    path: z.string().default("."),
    depth: z.number().int().min(1).max(5).default(3),
    max_results: z.number().int().min(1).max(50).default(20),
    include_ext: z.array(z.string()).optional(),
    cwd: z.string().optional(),
  }),
  func: async ({ query, path: dirPath, depth, max_results, include_ext, cwd }) => {
    const baseDir = resolveWorkingDirectory(cwd);
    const absolute = securePath(baseDir, dirPath);
    const files: string[] = [];
    await collectFiles(absolute, depth, 400, files);
    const matches: Array<{ file: string; line: number; snippet: string }> = [];

    for (const filePath of files) {
      if (matches.length >= max_results) break;
      if (include_ext?.length) {
        const ext = path.extname(filePath);
        if (!include_ext.includes(ext)) continue;
      }
      let content: string;
      try {
        content = await fs.readFile(filePath, "utf-8");
      } catch {
        continue;
      }
      const lines = content.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (matches.length < max_results && line.includes(query)) {
          matches.push({
            file: path.relative(baseDir, filePath),
            line: idx + 1,
            snippet: line.trim(),
          });
        }
      });
    }

    if (matches.length === 0) {
      return "Geen resultaten gevonden.";
    }
    return JSON.stringify(matches, null, 2);
  },
});
