#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { promises as fs } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import {
  Command as LangGraphCommand,
  isGraphInterrupt,
} from "@langchain/langgraph";
import { buildAppGraph } from "./orchestrator/workflow.js";
import {
  type AppState,
  type Plan,
  createInitialState,
} from "./orchestrator/appState.js";
import {
  applyDiffText,
  configureTracing,
  ensureCleanWorkingTree,
  logEvent,
  popStash,
  resolveWorkingDirectory,
  stashChanges,
} from "./tools/index.js";

const program = new Command();

program
  .name("dev-agents")
  .description("LangGraph multi-agent MVP (Planner → Coder → Tester)")
  .argument("<task>", "Gebruikersverzoek dat het team moet uitvoeren.")
  .option("--cwd <path>", "Werkdirectory override voor tooling.")
  .option(
    "--auto <mode>",
    "Automatische approvals (true/false).",
    "true",
  )
  .option("--trace", "Schakel LangSmith tracing in")
  .option(
    "--trace-project <name>",
    "Naam van het LangSmith project",
    "dev-agents",
  )
  .action(async (task, options) => {
    if (options.trace) {
      configureTracing(options.traceProject);
    }
    const workingDirectory = resolveWorkingDirectory(options.cwd);
    const autoApprove = String(options.auto ?? "true").toLowerCase() !== "false";
    const graph = buildAppGraph();
    const state = createInitialState(task);

    const manifestPath = path.join(workingDirectory, "AGENTS.md");
    try {
      state.agentsManifest = await fs.readFile(manifestPath, "utf-8");
    } catch {
      state.agentsManifest = "";
      console.warn(`[WARN] Kon AGENTS.md niet lezen op ${manifestPath}`);
    }

    state.metadata = {
      ...(state.metadata ?? {}),
      workingDirectory,
      autoApprove,
    };

    console.log(`🚀 Start workflow voor taak: ${task}`);
    console.log(`📁 Werkdirectory: ${workingDirectory}`);
    logEvent(`Run start | task="${task}" | cwd=${workingDirectory}`);

    const threadId = `dev-agents-${Date.now()}`;
    const config = {
      configurable: {
        thread_id: threadId,
      },
    };

    let invocationInput: AppState | LangGraphCommand = state;

    try {
      while (true) {
        try {
          const inputValue =
            invocationInput instanceof LangGraphCommand
              ? invocationInput
              : (invocationInput as AppState);
          const result = await graph.invoke(inputValue as any, config);
          const manualHandled = await handleManualApprovals(
            result as AppState,
            workingDirectory,
            autoApprove,
          );
          if (manualHandled) {
            invocationInput = result as AppState;
            continue;
          }
          console.log("✅ Workflow afgerond. Laatste state:");
          console.dir(result, { depth: null });
          printFinalSummary(result as AppState);
          break;
        } catch (error) {
          if (!isGraphInterrupt(error)) {
            throw error;
          }

          const interruptPayload = error.interrupts?.[0]?.value;
          if (!interruptPayload) {
            throw error;
          }

          const resumeValue = await handleInterrupt(
            interruptPayload,
            workingDirectory,
            autoApprove,
          );
          invocationInput = new LangGraphCommand({ resume: resumeValue });
        }
      }
    } finally {
    }
  });

program.parseAsync(process.argv);

type ApprovalPayload =
  | {
      type: "plan_approval_required";
      plan: Plan;
    }
  | {
      type: "diff_approval_required";
      diff: string;
      task: AppState["currentTask"];
    }
  | {
      type: "review_feedback";
      review: NonNullable<AppState["reviewReport"]>;
    }
  | {
      type: "docs_approval_required";
      diff: string;
      summary?: string;
    };

type ApprovalResponse = {
  approved: boolean;
  notes?: string;
  appliedFiles?: string[];
  decision?: "accept" | "redo";
  allowDirty?: boolean;
};

const handleInterrupt = async (
  payload: ApprovalPayload,
  workingDirectory: string,
  autoApprove: boolean,
): Promise<ApprovalResponse> => {
  const autoResponse = (
    type: ApprovalPayload["type"],
  ): ApprovalResponse => {
    console.log(`[Auto] Automatische ${type} goedkeuring toegepast.`);
    return { approved: true, allowDirty: true };
  };

  if (payload.type === "plan_approval_required") {
    if (autoApprove) {
      return autoResponse(payload.type);
    }
    printPlan(payload.plan);
    const approved = await askYesNo(
      "Plan goedkeuren? (y = ja, n = nee, q = stop)",
    );
    const notes = await askOptionalText(
      approved
        ? "Opmerkingen bij het plan? (enter om over te slaan): "
        : "Waarom keur je het plan af? (enter om over te slaan): ",
    );
    return { approved, notes };
  }

  if (payload.type === "diff_approval_required") {
    if (autoApprove) {
      return autoResponse(payload.type);
    }
    printDiff(payload);
    const approved = await askYesNo(
      "Codewijziging goedkeuren? (y = ja, n = nee, q = stop)",
    );
    if (!approved) {
      const notes = await askOptionalText(
        "Wat moet er aangepast worden? (enter om over te slaan): ",
      );
      return { approved: false, notes };
    }

    const cleanStatus = ensureCleanWorkingTree(workingDirectory);
    let allowDirty = cleanStatus.clean;
    if (!cleanStatus.clean) {
      console.warn("⚠️  Git-status: workspace bevat wijzigingen:");
      cleanStatus.files?.forEach((file) => console.warn(`  ${file}`));
      const proceed = await askYesNo(
        "Workspace niet clean. Diff toch toepassen? (y/n)",
      );
      if (!proceed) {
        const notes = await askOptionalText(
          "Diff niet toegepast wegens dirty repo. Opmerkingen? ",
        );
        return {
          approved: false,
          notes:
            notes ??
            "Diff geannuleerd: maak repo schoon of commit wijzigingen om door te gaan.",
        };
      }
      allowDirty = true;
    }

    const notes = await askOptionalText(
      "Opmerkingen bij de diff? (enter om over te slaan): ",
    );
    return {
      approved: true,
      notes,
      allowDirty,
    };
  }

  if (payload.type === "review_feedback") {
    if (autoApprove) {
      console.log("[Auto] Review automatisch geaccepteerd.");
      return {
        approved: true,
        decision: "accept",
        notes: "Auto-approved review",
      };
    }
    printReview(payload.review);
    if (payload.review.status === "CHANGES_REQUESTED") {
      const redo = await askYesNo(
        "Reviewer vraagt wijzigingen. Terug naar Coder? (y = ja, n = override)",
      );
      const notes = await askOptionalText(
        redo
          ? "Opmerkingen voor de Coder? (enter om over te slaan): "
          : "Waarom override je de review? (enter om over te slaan): ",
      );
      return {
        approved: !redo,
        decision: redo ? "redo" : "accept",
        notes,
      };
    }

   const approved = await askYesNo(
      "Reviewer keurde goed. Doorgaan naar Docs? (y/n)",
    );
    const notes = await askOptionalText(
      approved
        ? "Aanvullende opmerkingen? (enter om over te slaan): "
        : "Waarom door wil je niet door? (enter om over te slaan): ",
    );
    return {
      approved,
      decision: approved ? "accept" : "redo",
      notes,
    };
  }

  if (payload.type === "docs_approval_required") {
    if (autoApprove) {
      return autoResponse(payload.type);
    }
    console.log("📝 Documentatie-update ter goedkeuring:");
    if (payload.summary) {
      console.log(`Samenvatting: ${payload.summary}`);
    }
    console.log(payload.diff || "(geen doc diff)");
    const approved = await askYesNo(
      "Doc-wijzigingen toepassen? (y = ja, n = nee, q = stop)",
    );
    if (!approved) {
      const notes = await askOptionalText(
        "Waarom afgekeurd? (enter om over te slaan): ",
      );
      return { approved: false, notes };
    }

    let allowDirty = true;
    const cleanStatus = ensureCleanWorkingTree(workingDirectory);
    if (!cleanStatus.clean) {
      console.warn("⚠️  Git-status: workspace bevat wijzigingen:");
      cleanStatus.files?.forEach((file) => console.warn(`  ${file}`));
      const proceed = await askYesNo(
        "Workspace niet clean. Doc diff toch toepassen? (y/n)",
      );
      if (!proceed) {
        const notes = await askOptionalText(
          "Doc diff niet toegepast, opmerkingen? ",
        );
        return { approved: false, notes };
      }
      allowDirty = true;
    }

    const notes = await askOptionalText(
      "Opmerkingen voor docs? (enter om over te slaan): ",
    );
    return { approved: true, notes, allowDirty };
  }

  throw new Error(
    `Onbekende interrupt payload ontvangen: ${JSON.stringify(payload)}`,
  );
};


const handleManualApprovals = async (
  state: AppState,
  workingDirectory: string,
  autoApprove: boolean,
): Promise<boolean> => {
  if (!state) {
    return false;
  }
  if (autoApprove) {
    state.metadata = {
      ...(state.metadata ?? {}),
      autoApprove,
    };
  }

  if (state.plan && !state.approvals.planApproved) {
    printPlan(state.plan);
    let approved = true;
    let notes: string | undefined;
    if (!autoApprove) {
      approved = await askYesNo(
        "Plan goedkeuren? (y = ja, n = nee, q = stop)",
      );
      notes = await askOptionalText(
        approved
          ? "Opmerkingen bij het plan? (enter om over te slaan): "
          : "Waarom keur je het plan af? (enter om over te slaan): ",
      );
    } else {
      console.log("[Auto] Plan automatisch goedgekeurd.");
      notes = "Auto-approved plan";
    }
    state.metadata = {
      ...(state.metadata ?? {}),
      manualPlanNotes: notes,
      lastManualApproval: {
        type: "plan",
        approved,
        timestamp: new Date().toISOString(),
      },
    };
    state.approvals = {
      ...state.approvals,
      planApproved: approved,
    };
    if (!approved) {
      state.plan = null;
      state.currentTask = null;
    }
    return true;
  }

  if (state.lastDiff && !state.approvals.diffApproved) {
    printDiff({ diff: state.lastDiff, task: state.currentTask });
    let approved = true;
    let notes: string | undefined;
    if (!autoApprove) {
      approved = await askYesNo(
        "Codewijziging goedkeuren? (y = ja, n = nee, q = stop)",
      );
      if (!approved) {
        notes = await askOptionalText(
          "Wat moet er aangepast worden? (enter om over te slaan): ",
        );
      }
    } else {
      console.log("[Auto] Diff automatisch goedgekeurd.");
      notes = "Auto-approved diff";
    }
    if (!approved) {
      state.lastDiff = null;
      state.approvals = {
        ...state.approvals,
        diffApproved: false,
      };
      state.metadata = {
        ...(state.metadata ?? {}),
        manualDiffNotes: notes,
        diffApplied: false,
      };
      return true;
    }

    let allowDirty = true;
    const cleanStatus = ensureCleanWorkingTree(workingDirectory);
    if (!cleanStatus.clean) {
      console.warn("⚠️  Git-status: workspace bevat wijzigingen:");
      cleanStatus.files?.forEach((file) => console.warn(`  ${file}`));
      if (!autoApprove) {
        const proceed = await askYesNo(
          "Workspace niet clean. Diff toch toepassen? (y/n)",
        );
        if (!proceed) {
          const noteText = await askOptionalText(
            "Diff niet toegepast wegens dirty repo. Opmerkingen? ",
          );
          state.metadata = {
            ...(state.metadata ?? {}),
            manualDiffNotes: noteText,
            diffApplied: false,
          };
          return true;
        }
      } else {
        console.log("[Auto] Dirty workspace genegeerd voor diff.");
      }
      allowDirty = true;
    }

    const applyResult = await applyDiffWithGuardCli(
      state.lastDiff,
      workingDirectory,
      allowDirty,
    );
    if (!applyResult.success) {
      console.error(`[CLI] Diff toepassen mislukt: ${applyResult.message}`);
      state.metadata = {
        ...(state.metadata ?? {}),
        diffApplied: false,
        diffError: applyResult.message,
      };
      return true;
    }

    state.approvals = {
      ...state.approvals,
      diffApproved: true,
      docsApproved: false,
      reviewAcknowledged: false,
    };
    state.metadata = {
      ...(state.metadata ?? {}),
      diffApplied: true,
      lastAppliedFiles: applyResult.appliedFiles,
    };
    return true;
  }

  if (state.reviewReport && !state.approvals.reviewAcknowledged) {
    printReview(state.reviewReport);
    if (state.reviewReport.status === "CHANGES_REQUESTED") {
      let redo = true;
      let notes: string | undefined;
      if (!autoApprove) {
        redo = await askYesNo(
          "Reviewer vraagt wijzigingen. Terug naar Coder? (y = ja, n = override)",
        );
        notes = await askOptionalText(
          redo
            ? "Opmerkingen voor de Coder? (enter om over te slaan): "
            : "Waarom override je de review? (enter om over te slaan): ",
        );
      } else {
        console.log("[Auto] Review change request automatisch geaccepteerd (terug naar coder).");
        redo = true;
        notes = "Auto-approved reviewer change request";
      }
      state.reviewReport = {
        ...state.reviewReport,
        notes: notes ?? state.reviewReport.notes,
        status: redo ? "CHANGES_REQUESTED" : "APPROVED",
      };
      state.approvals = {
        ...state.approvals,
        reviewAcknowledged: true,
      };
      state.metadata = {
        ...(state.metadata ?? {}),
        reviewDecision: redo ? "redo" : "accept",
        reviewNotes: notes,
      };
      return true;
    }

    let approved = true;
    let notes: string | undefined;
    if (!autoApprove) {
      approved = await askYesNo(
        "Reviewer keurde goed. Doorgaan naar Docs? (y/n)",
      );
      notes = await askOptionalText(
        approved
          ? "Aanvullende opmerkingen? (enter om over te slaan): "
          : "Waarom door wil je niet door? (enter om over te slaan): ",
      );
    } else {
      console.log("[Auto] Review goedgekeurd en door naar docs.");
      notes = "Auto-approved reviewer approval";
    }
    state.approvals = {
      ...state.approvals,
      reviewAcknowledged: true,
    };
    state.reviewReport = {
      ...state.reviewReport,
      status: approved ? "APPROVED" : "CHANGES_REQUESTED",
      notes: notes ?? state.reviewReport.notes,
    };
    state.metadata = {
      ...(state.metadata ?? {}),
      reviewDecision: approved ? "accept" : "redo",
      reviewNotes: notes,
    };
    return true;
  }

  const docsDiff = state.metadata?.docsDiff as string | undefined;
  if (
    docsDiff &&
    state.metadata?.docsNeedsApproval &&
    !state.approvals.docsApproved
  ) {
    console.log("📝 Documentatie-update ter goedkeuring:");
    if (state.metadata?.docsSummary) {
      console.log(`Samenvatting: ${state.metadata.docsSummary}`);
    }
    console.log(docsDiff || "(geen doc diff)");
    let approved = true;
    let notes: string | undefined;
    if (!autoApprove) {
      approved = await askYesNo(
        "Doc-wijzigingen toepassen? (y = ja, n = nee, q = stop)",
      );
      if (!approved) {
        notes = await askOptionalText(
          "Waarom afgekeurd? (enter om over te slaan): ",
        );
      }
    } else {
      console.log("[Auto] Docs diff automatisch goedgekeurd.");
      notes = "Auto-approved docs diff";
    }
    if (!approved) {
      state.metadata = {
        ...(state.metadata ?? {}),
        docsApprovalNotes: notes,
      };
      return true;
    }

    const cleanStatus = ensureCleanWorkingTree(workingDirectory);
    let allowDirty = cleanStatus.clean;
    if (!cleanStatus.clean) {
      console.warn("⚠️  Git-status: workspace bevat wijzigingen:");
      cleanStatus.files?.forEach((file) => console.warn(`  ${file}`));
      if (!autoApprove) {
        const proceed = await askYesNo(
          "Workspace niet clean. Doc diff toch toepassen? (y/n)",
        );
        if (!proceed) {
          const docNotes = await askOptionalText(
            "Doc diff niet toegepast, opmerkingen? ",
          );
          state.metadata = {
            ...(state.metadata ?? {}),
            docsApprovalNotes: docNotes,
          };
          return true;
        }
      } else {
        console.log("[Auto] Dirty workspace genegeerd voor docs diff.");
      }
      allowDirty = true;
    }

    const applyResult = await applyDiffWithGuardCli(
      docsDiff,
      workingDirectory,
      allowDirty,
    );
    if (!applyResult.success) {
      console.error(`[CLI] Docs diff toepassen mislukt: ${applyResult.message}`);
      state.metadata = {
        ...(state.metadata ?? {}),
        docsDiffError: applyResult.message,
      };
      return true;
    }

    state.approvals = {
      ...state.approvals,
      docsApproved: true,
    };
    state.metadata = {
      ...(state.metadata ?? {}),
      docsNeedsApproval: false,
      docsDiff: undefined,
      lastDocsFiles: applyResult.appliedFiles,
    };
    return true;
  }

  return false;
};

const applyDiffWithGuardCli = async (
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

  const stashResult = stashChanges(workingDirectory);
  if (!stashResult.success) {
    console.warn(`[CLI] Git stash mislukt: ${stashResult.message ?? "onbekend"}`);
  }

  const result = await applyDiffText(diff, workingDirectory);
  if (result.failedFiles.length > 0) {
    popStash(workingDirectory);
    return {
      success: false,
      appliedFiles: result.updatedFiles,
      message: result.failedFiles.map((f) => `${f.file}: ${f.error}`).join("; "),
    };
  }

  popStash(workingDirectory);
  return {
    success: true,
    appliedFiles: result.updatedFiles,
  };
};

const askYesNo = async (question: string): Promise<boolean> => {
  const rl = createInterface({ input, output });
  while (true) {
    const answer = (await rl.question(`${question} `)).trim().toLowerCase();
    if (answer === "y" || answer === "yes") {
      rl.close();
      return true;
    }
    if (answer === "" || answer === "n" || answer === "no") {
      rl.close();
      return false;
    }
    if (["q", "quit", "stop"].includes(answer)) {
      rl.close();
      console.log("👋 Workflow afgebroken door gebruiker.");
      process.exit(0);
    }
    console.log("Antwoord met y (ja), n (nee) of q (stop).");
  }
};

const askOptionalText = async (
  question: string,
): Promise<string | undefined> => {
  const rl = createInterface({ input, output });
  const inputText = (await rl.question(question)).trim();
  rl.close();
  return inputText.length > 0 ? inputText : undefined;
};

const printPlan = (plan: Plan) => {
  console.log("📝 Voorstel van PlannerAgent:");
  if (plan.goals?.length) {
    console.log("  Doelen:");
    plan.goals.forEach((goal, idx) => {
      console.log(`   ${idx + 1}. ${goal}`);
    });
  }
  if (plan.assumptions?.length) {
    console.log("  Aannames:");
    plan.assumptions.forEach((assumption, idx) => {
      console.log(`   ${idx + 1}. ${assumption}`);
    });
  }
  if (plan.tasks?.length) {
    console.log("  Taken:");
    plan.tasks.forEach((task, idx) => {
      console.log(
        `   ${idx + 1}. [${task.id}] ${task.title} - ${task.description}`,
      );
      if (task.files?.length) {
        console.log(`      Bestanden: ${task.files.join(", ")}`);
      }
      if (task.tools?.length) {
        console.log(`      Tools: ${task.tools.join(", ")}`);
      }
      if (task.acceptance) {
        console.log(`      Acceptatie: ${task.acceptance}`);
      }
      if (task.dependencies?.length) {
        console.log(`      Afhankelijkheden: ${task.dependencies.join(", ")}`);
      }
      if (task.notes?.length) {
        console.log(`      Notities: ${task.notes.join(" | ")}`);
      }
    });
  }
  if (plan.openQuestions?.length) {
    console.log("  Open vragen / blockers:");
    plan.openQuestions.forEach((q, idx) => {
      console.log(`   ${idx + 1}. ${q}`);
    });
  }
  if (plan.metadata?.lintCommand || plan.metadata?.docsRequired) {
    console.log("  Metadata:");
    if (plan.metadata.lintCommand) {
      console.log(`    lintCommand: ${plan.metadata.lintCommand}`);
    }
    if (plan.metadata.docsRequired !== undefined) {
      console.log(`    docsRequired: ${plan.metadata.docsRequired}`);
    }
    if (plan.metadata.riskNotes?.length) {
      console.log(
        `    risico's: ${plan.metadata.riskNotes.join(" | ")}`,
      );
    }
  }
};

const printDiff = (payload: {
  diff: string;
  task: AppState["currentTask"];
}) => {
  console.log("💾 Diff ter beoordeling:");
  if (payload.task) {
    console.log(
      `  Taak ${payload.task.id}: ${payload.task.title} (${payload.task.description})`,
    );
  }
  console.log(payload.diff);
};

const printReview = (
  review: NonNullable<AppState["reviewReport"]>,
) => {
  console.log("🔍 Reviewrapport:");
  console.log(`  Status: ${review.status}`);
  if (review.notes) {
    console.log(`  Notities: ${review.notes}`);
  }
  if (review.findings?.length) {
    console.log("  Bevindingen:");
    review.findings.forEach((finding, idx) => {
      console.log(
        `   ${idx + 1}. [${finding.severity}] ${finding.summary} (${finding.file ?? "onbekend"}${
          finding.line ? `:${finding.line}` : ""
        })`,
      );
      if (finding.details) {
        console.log(`      ${finding.details}`);
      }
      if ((finding as any).recommendation) {
        console.log(`      Advies: ${(finding as any).recommendation}`);
      }
    });
  }
  if ((review as any).testsRecommended?.length) {
    console.log("  Aanbevolen tests:");
    (review as any).testsRecommended.forEach((test: string) => {
      console.log(`    - ${test}`);
    });
  }
};

const printFinalSummary = (state: AppState) => {
  console.log("\n===== Eindrapport =====");
  if (state.testResults) {
    console.log(
      `Tests: ${state.testResults.test_status} (${state.testResults.command})`,
    );
  } else {
    console.log("Tests: niet uitgevoerd");
  }

  if (state.reviewReport) {
    console.log(`Review: ${state.reviewReport.status}`);
    if (state.reviewReport.findings?.length) {
      console.log(
        `  Bevindingen: ${state.reviewReport.findings.length} (laatste: ${state.reviewReport.findings[0].summary})`,
      );
    }
  } else {
    console.log("Review: niet uitgevoerd");
  }

  const docsSummary = state.metadata?.docsSummary as string | undefined;
  if (docsSummary) {
    console.log(`Docs: ${docsSummary}`);
  } else {
    console.log("Docs: geen updates");
  }
  console.log("=======================\n");

  logEvent(
    `Summary | tests=${state.testResults?.test_status ?? "N/A"} | review=${
      state.reviewReport?.status ?? "N/A"
    } | docs=${docsSummary ?? "none"}`,
  );
};
