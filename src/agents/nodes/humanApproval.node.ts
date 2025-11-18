import { interrupt } from "@langchain/langgraph";
import type { AppState } from "../../orchestrator/appState.js";
import {
  applyDiffText,
  ensureCleanWorkingTree,
  logEvent,
  popStash,
  stashChanges,
} from "../../tools/index.js";
import { getDefaultWorkingDirectory } from "../catalog.js";

type ApprovalResponse = {
  approved: boolean;
  notes?: string;
  appliedFiles?: string[];
  decision?: "accept" | "redo";
  allowDirty?: boolean;
};

const captureMetadata = (
  state: AppState,
  type: "plan" | "diff" | "review",
  response: ApprovalResponse,
) => {
  const previousMeta = state.metadata ?? {};
  return {
    ...previousMeta,
    lastApproval: {
      type,
      approved: response?.approved ?? false,
      notes: response?.notes,
      timestamp: new Date().toISOString(),
      appliedFiles: response?.appliedFiles ?? [],
    },
  };
};

export const humanApprovalNode = async (
  state: AppState,
): Promise<Partial<AppState>> => {
  if (state.plan && !state.approvals.planApproved) {
    console.log("[HumanApproval] plan interrupt trigger");
    const resume = (await interrupt({
      type: "plan_approval_required",
      plan: state.plan,
    })) as ApprovalResponse;

    if (!resume?.approved) {
      return {
        plan: null,
        currentTask: null,
        approvals: {
          ...state.approvals,
          planApproved: false,
        },
        metadata: captureMetadata(state, "plan", resume),
      };
    }

    return {
      approvals: {
        ...state.approvals,
        planApproved: true,
      },
      metadata: captureMetadata(state, "plan", resume),
    };
  }

  if (state.lastDiff && !state.approvals.diffApproved) {
    const resume = (await interrupt({
      type: "diff_approval_required",
      diff: state.lastDiff,
      task: state.currentTask,
    })) as ApprovalResponse;

    if (!resume?.approved) {
      return {
        lastDiff: null,
        approvals: {
          ...state.approvals,
          diffApproved: false,
        },
        metadata: {
          ...captureMetadata(state, "diff", resume),
          diffApplied: false,
        },
      };
    }

    const workingDirectory =
      (state.metadata?.workingDirectory as string | undefined) ||
      getDefaultWorkingDirectory();

    const stashResult = stashChanges(workingDirectory);
    if (!stashResult.success) {
      console.error(`[HITL] Git stash mislukt: ${stashResult.message}`);
    }

    const applyResult = await applyDiffWithGuard(
      state.lastDiff,
      workingDirectory,
      resume.allowDirty ?? true,
    );

    if (!applyResult.success) {
      console.error(`[HITL] Diff toepassen mislukt: ${applyResult.message}`);
      popStash(workingDirectory);
      return {
        approvals: {
          ...state.approvals,
          diffApproved: false,
        },
        metadata: {
          ...(state.metadata ?? {}),
          diffApplied: false,
          diffError: applyResult.message,
        },
      };
    }

    console.log(
      `✅ Diff toegepast op: ${applyResult.appliedFiles.join(", ") || "(geen)"}`,
    );
    logEvent(
      `Diff applied | files=${applyResult.appliedFiles.join(",") || "(none)"}`,
    );

    const metadataWithFiles = captureMetadata(state, "diff", {
      ...resume,
      appliedFiles: applyResult.appliedFiles,
    });

    popStash(workingDirectory);

    return {
      approvals: {
        ...state.approvals,
        diffApproved: true,
        reviewAcknowledged: false,
        docsApproved: false,
      },
      metadata: {
        ...metadataWithFiles,
        diffApplied: true,
        lastAppliedFiles: applyResult.appliedFiles,
      },
    };
  }

  if (state.reviewReport && !state.approvals.reviewAcknowledged) {
    const resume = (await interrupt({
      type: "review_feedback",
      review: state.reviewReport,
    })) as ApprovalResponse;

    const decision = resume?.decision ??
      (state.reviewReport.status === "CHANGES_REQUESTED"
        ? "redo"
        : "accept");

    const updatedStatus =
      decision === "accept" ? "APPROVED" : "CHANGES_REQUESTED";

    return {
      reviewReport: {
        ...state.reviewReport,
        status: updatedStatus,
        notes: resume?.notes ?? state.reviewReport.notes,
      },
      approvals: {
        ...state.approvals,
        reviewAcknowledged: true,
      },
      metadata: {
        ...captureMetadata(state, "diff", resume),
        reviewDecision: decision,
      },
    };
  }

  const docsDiff = state.metadata?.docsDiff as string | undefined;
  if (state.metadata?.docsNeedsApproval && docsDiff && !state.approvals.docsApproved) {
    const resume = (await interrupt({
      type: "docs_approval_required",
      diff: docsDiff,
      summary: state.metadata?.docsSummary,
    })) as ApprovalResponse;

    if (!resume?.approved) {
      return {
        metadata: {
          ...(state.metadata ?? {}),
          docsApprovalNotes: resume?.notes,
        },
      };
    }

    const workingDirectory =
      (state.metadata?.workingDirectory as string | undefined) ||
      getDefaultWorkingDirectory();

    const stashResult = stashChanges(workingDirectory);
    if (!stashResult.success) {
      console.error(`[HITL] Git stash (docs) mislukt: ${stashResult.message}`);
    }

    const applyResult = await applyDiffWithGuard(
      docsDiff,
      workingDirectory,
      resume.allowDirty ?? true,
    );

    if (!applyResult.success) {
      console.error(`[HITL] Docs diff toepassen mislukt: ${applyResult.message}`);
      popStash(workingDirectory);
      return {
        metadata: {
          ...(state.metadata ?? {}),
          docsDiffError: applyResult.message,
        },
      };
    }

    console.log(
      `📚 Docs diff toegepast op: ${applyResult.appliedFiles.join(", ") || "(geen)"}`,
    );
    logEvent(
      `Docs diff applied | files=${applyResult.appliedFiles.join(",") || "(none)"}`,
    );
    const metadata = captureMetadata(state, "diff", {
      ...resume,
      appliedFiles: applyResult.appliedFiles,
    });

    popStash(workingDirectory);

    return {
      approvals: {
        ...state.approvals,
        docsApproved: true,
      },
      metadata: {
        ...metadata,
        lastDocsFiles: applyResult.appliedFiles,
        docsDiff: undefined,
        docsNeedsApproval: false,
      },
    };
  }

  return {};
};

const applyDiffWithGuard = async (
  diff: string,
  workingDirectory: string,
  allowDirty: boolean,
): Promise<{ success: boolean; appliedFiles: string[]; message?: string }> => {
  const status = ensureCleanWorkingTree(workingDirectory);
  if (!status.clean && !allowDirty) {
    return {
      success: false,
      appliedFiles: [],
      message: status.message ?? "Workspace is niet schoon",
    };
  }

  const result = await applyDiffText(diff, workingDirectory);
  if (result.failedFiles.length > 0) {
    return {
      success: false,
      appliedFiles: result.updatedFiles,
      message: result.failedFiles.map((f) => `${f.file}: ${f.error}`).join("; "),
    };
  }

  return {
    success: true,
    appliedFiles: result.updatedFiles,
  };
};
