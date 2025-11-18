// TODO: implementeer Werk README bij.
# dev-agents orchestrator

Virtueel multi-agent dev-team op basis van LangGraph. Deze README beschrijft hoe je de CLI runt, tracing/logging activeert, en wat de belangrijkste configuratiebestanden zijn.

## CLI gebruik

```
npm install
# stel API keys in voor LLM's / tracing
export OPENAI_API_KEY="sk-..."
# optioneel: ander model kiezen
# export OPENAI_MODEL="gpt-4o-mini"
# optioneel: LangSmith tracing (zet aan wanneer nodig)
# export LANGCHAIN_API_KEY="lsv2_..."
# export LANGCHAIN_TRACING_V2=true
# export LANGCHAIN_PROJECT="dev-agents"
npm run dev-team -- "beschrijf je taak"
```

Of gebruik het meegeleverde script zodat `.env` automatisch geladen wordt:

```
./load-env.sh npm run dev-team -- "beschrijf je taak"
```

Runner flow: `scripts/run-cli.js`
1. Probeert `tsx src/cli.ts` (snelste iteratie).
2. Valt terug op `ts-node --esm src/cli.ts` (realtime TypeScript uitvoering).
3. Fallback: `npm run build` + `node dist/cli.js`.

CLI flags:
- `--cwd`: alternatief pad (default workspace pad).
- `--trace`: zet LangSmith tracing aan zolang `LANGCHAIN_TRACING_V2=true` en keys zijn gezet.
- `--trace-project`: naam van het LangSmith project (default `dev-agents`).

## Logging & tracing
- Console toont HITL prompts, diff/informatie en node-uitvoer.
- Persistente logs: `logs/dev-agents.log` (tester output, reviewer bevindingen, docs samenvatting, diff events, eindrapport).
- Tracing: `npm run dev-team -- --trace --trace-project <naam>` (vereist LangSmith API key + host in env).

## Config & prompts
- `config/agents.catalog.json`: agent metadata (tools, prompts, modellen).
- `src/agents/prompts/*.prompt.md`: systeemprompts voor Planner, Coder, Tester, Reviewer, Docs.
- `src/agents/nodes/`: node-implementaties (LLM pipelines, logging, metadata updates).

## Modelconfiguratie (GPT-5.1 familie)
- Alle agents draaien standaard op GPT-5.1 varianten (planner/reviewer → `gpt-5.1`, coder → `gpt-5.1-codex`, docs → `gpt-5.1-codex-mini`, tester → `gpt-5.1-chat-latest`). Pas dit aan in `config/agents.catalog.json`.
- De catalogus ondersteunt `reasoningEffort` (`none|minimal|low|medium|high`). We gebruiken standaard `medium` voor denkwerk (planner/coder/reviewer) en `low` voor ondersteunende rollen.
- De CLI logt per agent-run welk model/reasoninglevel is gebruikt. Stel optioneel `OPENAI_REASONING_EFFORT_DEFAULT` en/of `OPENAI_MODEL` in als fallback.
- Dankzij GPT-5.1 kun je grotere context (tot honderden k tokens) meegeven, maar vat grote bestanden samen om kosten te beperken.

## Workflow samenvatting
1. Planner genereert plan (AGENTS.md lezen) → HITL approval.
2. Coder levert diff → HITL → humanApproval past diff automatisch toe (git stash/pop safeguard).
3. Tester draait optioneel lint (`metadata.lintCommand`) en daarna `npm test`/`npm audit`.
4. Reviewer analyseert diff (checklist: security, error handling, docs/tests) en kan terug sturen.
5. Docs-agent leest de gewijzigde files en produceert docstrings → HITL → diff-toepassing.
6. CLI print eindrapport; logs+tracing bevatten volledige history.

## Tooling/Lint/Audit
- package scripts: `lint:check`, `lint`, `audit`.
- Tester-node kan via metadata `lintCommand` uitvoeren (bijv. `npm run lint:check`).
- DevOps hooks (n8n) kunnen run_shell_command gebruiken (nog te integreren).
- Extra filesystem tools: `filesystem_list` en `filesystem_search` zodat agents bestanden kunnen opsommen of tekstsnippets zoeken.

## Tracing (LangSmith)
1. Zet `LANGCHAIN_API_KEY`, `LANGCHAIN_PROJECT`, en `LANGCHAIN_TRACING_V2=true` (bij voorkeur tijdelijk) in `.env`.
2. Start de CLI met `--trace` (bijv. `./load-env.sh npm run dev-team -- --trace "taak"`).
3. Runs verschijnen in https://smith.langchain.com/ binnen het gekozen project.
4. Klaar? Zet `LANGCHAIN_TRACING_V2=false` om timeouts te voorkomen wanneer je niet traceert.

## TODO/Roadmap
- Observability uitbreiden (Langfuse, n8n Webhooks).
- README uitbreiden met troubleshooting + API instructies.
- Prompt checklists verfijnen en automatische validaties toevoegen.
