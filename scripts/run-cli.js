#!/usr/bin/env node
const { spawnSync } = require("node:child_process");

const args = process.argv.slice(2);

const run = (cmd, label) => {
  const result = spawnSync(cmd[0], cmd.slice(1), {
    stdio: "inherit",
    env: process.env,
  });
  if (result.error) {
    console.error(`[${label}] fout:`, result.error.message);
    return { status: result.status ?? 1 };
  }
  return { status: result.status ?? 0 };
};

const attempt = (cmd, label) => {
  console.log(`[Runner] probeert ${label}...`);
  const { status } = run(cmd, label);
  if (status !== 0) {
    console.warn(`[Runner] ${label} faalde met status ${status}.`);
    return false;
  }
  return true;
};

const tsxCmd = ["npx", "tsx", "src/cli.ts", ...args];
if (attempt(tsxCmd, "tsx")) {
  process.exit(0);
}

const tsNodeCmd = ["npx", "ts-node", "--esm", "src/cli.ts", ...args];
if (attempt(tsNodeCmd, "ts-node")) {
  process.exit(0);
}

console.warn("[Runner] tsx en ts-node faalden, probeer gecompileerde build...");
if (!attempt(["npm", "run", "build"], "build")) {
  process.exit(1);
}

const nodeCmd = ["node", "dist/cli.js", ...args];
const final = run(nodeCmd, "node");
process.exit(final.status ?? 0);
