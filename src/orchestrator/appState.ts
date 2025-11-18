import type { BaseMessage } from "@langchain/core/messages";

export interface PlanTask {
  id: string;
  title: string;
  description: string;
  files?: string[];
  tools?: string[];
  acceptance?: string;
  dependencies?: string[];
  notes?: string[];
}

export interface PlanMetadata {
  lintCommand?: string;
  docsRequired?: boolean;
  riskNotes?: string[];
}

export interface Plan {
  goals: string[];
  assumptions?: string[];
  openQuestions?: string[];
  metadata?: PlanMetadata;
  tasks: PlanTask[];
}

export interface TaskProgress extends PlanTask {
  status: "pending" | "in_progress" | "done" | "blocked";
  progressNotes?: string;
}

export interface TestResults {
  command: string;
  test_status: "PASS" | "FAIL" | "ERROR";
  stdout: string;
  stderr: string;
  lint?: {
    command: string;
    status: "PASS" | "FAIL" | "SKIPPED";
    stdout?: string;
    stderr?: string;
  };
  notes?: string[];
}

export interface AppState {
  userRequest: string;
  agentsManifest?: string;
  plan: Plan | null;
  currentTask: TaskProgress | null;
  completedTasks: TaskProgress[];
  lastDiff: string | null;
  testResults: TestResults | null;
  reviewReport?: {
    status: "APPROVED" | "CHANGES_REQUESTED";
    findings: Array<{
      severity: "HIGH" | "MEDIUM" | "LOW";
      summary: string;
      file?: string;
      line?: number;
      details?: string;
    }>;
    notes?: string;
  } | null;
  messages: BaseMessage[];
  approvals: {
    planApproved: boolean;
    diffApproved: boolean;
    docsApproved: boolean;
    reviewAcknowledged: boolean;
  };
  metadata?: Record<string, unknown>;
}

export const createInitialState = (userRequest: string): AppState => ({
  userRequest,
  agentsManifest: "",
  plan: null,
  currentTask: null,
  completedTasks: [],
  lastDiff: null,
  testResults: null,
  reviewReport: null,
  messages: [],
  approvals: {
    planApproved: false,
    diffApproved: false,
    docsApproved: false,
    reviewAcknowledged: false,
  },
  metadata: {},
});
