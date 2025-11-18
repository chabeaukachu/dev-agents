import { logEvent } from "./logger.js";

export const configureTracing = (project?: string) => {
  process.env.LANGCHAIN_TRACING_V2 = "true";
  if (project) {
    process.env.LANGCHAIN_PROJECT = project;
  }
  console.log(
    `[Tracing] LangSmith tracing ingeschakeld voor project ${
      project ?? process.env.LANGCHAIN_PROJECT ?? "dev-agents"
    }`,
  );
  logEvent(`Tracing enabled | project=${project ?? process.env.LANGCHAIN_PROJECT ?? "dev-agents"}`);
};
