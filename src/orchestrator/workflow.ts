import { Annotation, END, Send, START, StateGraph } from "@langchain/langgraph";
import { MemorySaver } from "@langchain/langgraph-checkpoint";
import type { BaseMessage } from "@langchain/core/messages";
import type { AppState } from "./appState.js";
import { plannerNode } from "../agents/nodes/planner.node.js";
import { coderNode } from "../agents/nodes/coder.node.js";
import { testerNode } from "../agents/nodes/tester.node.js";
import { humanApprovalNode } from "../agents/nodes/humanApproval.node.js";
import { reviewerNode } from "../agents/nodes/reviewer.node.js";
import { docsNode } from "../agents/nodes/docs.node.js";

const AppStateAnnotation = Annotation.Root({
  userRequest: Annotation<string>(),
  agentsManifest: Annotation<string>(),
  plan: Annotation<AppState["plan"]>(),
  currentTask: Annotation<AppState["currentTask"]>(),
  completedTasks: Annotation<AppState["completedTasks"]>({
    reducer: (left, right) => left.concat(right ?? []),
  }),
  lastDiff: Annotation<AppState["lastDiff"]>(),
  testResults: Annotation<AppState["testResults"]>(),
  reviewReport: Annotation<AppState["reviewReport"]>(),
  messages: Annotation<BaseMessage[]>({
    reducer: (left, right) => {
      if (!right) return left;
      return left.concat(right);
    },
  }),
  approvals: Annotation<AppState["approvals"]>(),
  metadata: Annotation<Record<string, unknown>>(),
});

type GraphState = typeof AppStateAnnotation.State;

const wrapNode =
  (node: (state: AppState) => Promise<Partial<AppState>>) =>
  async (state: GraphState) => {
    const partialUpdate = await node(state as AppState);
    return partialUpdate;
  };

const routingFunction = (state: GraphState) => {
  console.log("[Router] plan?", Boolean(state.plan), "planApproved", state.approvals?.planApproved);
  if (!state.plan) {
    return new Send("planner", state);
  }

  if (!state.approvals.planApproved) {
    return new Send("human_approval", state);
  }

  if (!state.currentTask) {
    return END;
  }

  if (state.currentTask.status === "blocked") {
    console.warn(
      `[Router] Taak ${state.currentTask.id} staat op 'blocked'; workflow wordt gestopt. Notes: ${state.currentTask.progressNotes ?? "geen"}`,
    );
    return END;
  }

  if (!state.lastDiff) {
    return new Send("coder", state);
  }

  if (!state.approvals.diffApproved) {
    return new Send("human_approval", state);
  }

  if (!state.testResults) {
    return new Send("tester", state);
  }

  if (state.testResults.test_status !== "PASS") {
    return new Send("coder", state);
  }

  if (!state.reviewReport) {
    return new Send("reviewer", state);
  }

  if (!state.approvals.reviewAcknowledged) {
    return new Send("human_approval", state);
  }

  if (state.reviewReport.status === "CHANGES_REQUESTED") {
    return new Send("coder", state);
  }

  const docsNeedsApproval = Boolean(state.metadata?.docsNeedsApproval);
  if (docsNeedsApproval && !state.approvals.docsApproved) {
    return new Send("human_approval", state);
  }

  if (!state.approvals.docsApproved) {
    return new Send("docs", state);
  }

  return END;
};

const PATH_MAP: Record<string, any> = {
  planner: "planner",
  coder: "coder",
  tester: "tester",
  human_approval: "human_approval",
  reviewer: "reviewer",
  docs: "docs",
  __end__: END,
};

export const buildAppGraph = () => {
  const graphBuilder = new StateGraph(AppStateAnnotation);

  graphBuilder.addNode("planner", wrapNode(plannerNode));
  graphBuilder.addNode("coder", wrapNode(coderNode));
  graphBuilder.addNode("tester", wrapNode(testerNode));
  graphBuilder.addNode("human_approval", wrapNode(humanApprovalNode));
  graphBuilder.addNode("reviewer", wrapNode(reviewerNode));
  graphBuilder.addNode("docs", wrapNode(docsNode));

  graphBuilder.addConditionalEdges(START, routingFunction as any, PATH_MAP);
  (
    [
      "planner",
      "coder",
      "tester",
      "human_approval",
      "reviewer",
      "docs",
    ] as const
  ).forEach((node) => {
    graphBuilder.addConditionalEdges(node as any, routingFunction as any, PATH_MAP);
  });

  const checkpointer = new MemorySaver();
  return graphBuilder.compile({ checkpointer: checkpointer as any });
};
