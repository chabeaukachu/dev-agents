# dev-agents – Projectrichtlijnen

Deze AGENTS.md geeft de Planner/Coder/Tester context over deze repo. Breid dit document gerust uit; het wordt bij elke run ingeladen.

## 1. Projectoverzicht
- **Doel**: multi-agent “virtueel dev-team” bouwen gebaseerd op LangGraph (niveau 2.5 FSM).
- **Taal/stack**: Node.js 22, TypeScript (ES2022, NodeNext). CLI entry `src/cli.ts`.
- **Belangrijke tools**: LangChain/LangGraph, commander CLI, custom tools voor filesystem en shell-commando’s.

## 2. Architectuur & mappen
- `config/agents.catalog.json` – beschrijving van agents, standaard tools en default workingDirectory.
- `src/agents/` – prompts + node-implementaties (planner, coder, tester, reviewer, docs, humanApproval).
- `src/orchestrator/` – AppState-definitie + LangGraph workflow/router.
- `src/tools/` – shell/fs/git utils, diff-toepassing, tracing.
- `src/cli.ts` – CLI driver met Human-in-the-Loop (HITL) fallback + auto-approval opties.

## 3. Coding guidelines
- Hou TypeScript strict (geen `any` zonder reden, prefer duidelijke types/interfaces).
- Logging: gebruik bestaande `logEvent` helper voor noemenswaardige stappen.
- Voeg korte comments toe als de code minder vanzelfsprekend is (geen romannetjes).
- Diff’s moeten git-compatibel zijn (`--- a/file\n+++ b/file` met hunkheaders).

## 4. Testing & workflow
- **Tests**: `npm test` (momenteel placeholder, maar moet zonder fouten draaien).
- **Lint**: `npm run lint:check` (als taken lint tooling vereisen).
- CLI default: automatische plan/diff/review/docs approvals; start met `--no-auto` om opnieuw HITL te forceren.

## 5. HITL & approvals
- Planner/diff/review/docs lopen via `humanApproval.node.ts`. In automatische modus wordt dit zonder prompt afgehandeld, maar de node verwacht nog steeds de aangeleverde metadata.
- Zorg dat reviewer alleen `CHANGES_REQUESTED` terugstuurt wanneer er echte issues zijn; fallback mag `APPROVED` zijn.

## 6. Tooling spelregels
- `run_shell_command` moet altijd een concrete `cwd` meekrijgen (CLI voorziet dit).
- Filesystem writes/diffs moeten path traversal voorkomen (gebruik bestaande helpers).
- Vermijd `git stash` wanneer er nog geen initial commit is (CLI checkt dit, maar houd rekening met warnings).

## 7. LLM-modellen & reasoning
- Catalogus (`config/agents.catalog.json`) wijst alle rollen toe aan GPT-5.1 varianten (planner/reviewer `gpt-5.1`, coder `gpt-5.1-codex`, docs `gpt-5.1-codex-mini`, tester `gpt-5.1-chat-latest`).
- Elk agent record kan `reasoningEffort` bevatten (`none|minimal|low|medium|high`). Standaard: `medium` voor denkwerk, `low` voor ondersteunende rollen.
- Zet optioneel `OPENAI_MODEL` of `OPENAI_REASONING_EFFORT_DEFAULT` om fallbacks te sturen. De CLI logt per agent-run welk model/reasoning is gebruikt.
- GPT-5.1 ondersteunt grotere context windows; vat bestanden samen om onnodige reasoning-tokens te vermijden.

> Werk zoveel mogelijk autonoom: maak een plan, voer codewijzigingen uit, test lokale wijzigingen, vraag alleen menselijke input wanneer expliciet nodig (of wanneer `--no-auto` gebruikt wordt).***
