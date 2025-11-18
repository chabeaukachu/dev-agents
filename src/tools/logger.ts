import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

const LOG_DIR = path.resolve("logs");
const LOG_PATH = path.join(LOG_DIR, "dev-agents.log");

const ensureDir = async () => {
  await mkdir(LOG_DIR, { recursive: true });
};

export const logEvent = async (message: string) => {
  try {
    await ensureDir();
    const line = `[${new Date().toISOString()}] ${message}\n`;
    await appendFile(LOG_PATH, line, { encoding: "utf-8" });
  } catch (error) {
    console.error("[Logger] Kon log niet schrijven:", (error as Error).message);
  }
};
