import { execSync } from "node:child_process";
import path from "node:path";
import { resolveWorkingDirectory } from "./config.js";

export interface GitStatusInfo {
  isRepo: boolean;
  root?: string;
  porcelain: string[];
}

export const getGitStatus = (cwd?: string): GitStatusInfo => {
  const workingDir = resolveWorkingDirectory(cwd);
  try {
    const root = execSync("git rev-parse --show-toplevel", {
      cwd: workingDir,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    })
      .trim();
    const statusOutput = execSync("git status --porcelain", {
      cwd: workingDir,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return {
      isRepo: true,
      root,
      porcelain: statusOutput
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    };
  } catch (error) {
    return {
      isRepo: false,
      porcelain: [],
    };
  }
};

export const ensureCleanWorkingTree = (
  cwd?: string,
): { clean: boolean; message?: string; files?: string[] } => {
  const status = getGitStatus(cwd);
  if (!status.isRepo) {
    return {
      clean: true,
      message: "Geen git-repo; skip cleanliness check.",
    };
  }
  if (status.porcelain.length === 0) {
    return { clean: true };
  }
  return {
    clean: false,
    message: "Werkboom bevat niet-gecommit werk.",
    files: status.porcelain,
  };
};

const hasCommits = (cwd?: string): boolean => {
  try {
    execSync("git rev-parse --verify HEAD", {
      cwd: resolveWorkingDirectory(cwd),
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
};

export const stashChanges = (
  cwd?: string,
): { success: boolean; message?: string } => {
  const status = getGitStatus(cwd);
  if (!status.isRepo) {
    return { success: true, message: "Geen git repo" };
  }
  if (status.porcelain.length === 0) {
    return { success: true };
  }
  if (!hasCommits(cwd)) {
    return { success: true, message: "Geen commits; stash overgeslagen." };
  }
  try {
    execSync("git stash push -u -k -m 'dev-agent-temp'", {
      cwd: resolveWorkingDirectory(cwd),
      stdio: "ignore",
    });
    return { success: true };
  } catch (error) {
    return { success: false, message: (error as Error).message };
  }
};

export const popStash = (
  cwd?: string,
): { success: boolean; message?: string } => {
  const status = getGitStatus(cwd);
  if (!status.isRepo) {
    return { success: true };
  }
  if (!hasCommits(cwd)) {
    return { success: true };
  }
  try {
    const output = execSync("git stash list", {
      cwd: resolveWorkingDirectory(cwd),
      encoding: "utf-8",
    });
    if (!output.includes("dev-agent-temp")) {
      return { success: true };
    }
    execSync("git stash pop", {
      cwd: resolveWorkingDirectory(cwd),
      stdio: "ignore",
    });
    return { success: true };
  } catch (error) {
    return { success: false, message: (error as Error).message };
  }
};
