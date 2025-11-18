0. Executive Summary

Dit rapport schetst de architectuur, het ontwerp en het implementatieplan voor de transitie van een monolithische 'super-agent' naar een modulair, multi-agent 'virtueel dev-team'.
●	Fundamentele Verschuiving: De overstap is een noodzakelijke architecturale evolutie. Een 'super-agent' faalt in complexe, multi-step taken. Een team van gespecialiseerde agents (Coder, Tester, Reviewer) biedt robuustheid, onderhoudbaarheid en superieure resultaten door een duidelijke scheiding van verantwoordelijkheden.1
●	Aanbevolen Architectuur (MVP): Een "Niveau 2.5" model wordt aanbevolen. Dit is geen rigide, opinie-gedreven framework (Niveau 3), noch een simplistisch, breekbaar script (Niveau 2). Het is een expliciete, stateful orchestrator (een Finite State Machine) 4 gebouwd met de LangGraph.js bibliotheek.5
●	Kernvoordeel (Observability): Deze architectuurkeuze is direct ingegeven door de kritieke eis van de gebruiker voor "geen black-box".7 LangGraph.js biedt state-of-the-art, visuele tracing en debugging via tools zoals LangSmith 9 en Langfuse.11
●	Kernvoordeel (Human-in-the-Loop): De architectuur heeft native ondersteuning voor "Human-in-the-Loop" (HITL) workflows, cruciaal voor een ontwikkelaar. Dit wordt geïmplementeerd via de interrupt()-functie van LangGraph 12, die de flow pauzeert voor expliciete goedkeuring van plannen en code-diffs.
●	MVP Agent Team: Het voorgestelde startteam bestaat uit vijf gespecialiseerde rollen: Planner/RouterAgent (de orkestrator), CoderAgent (de ontwikkelaar), TestAgent (de QA-engineer), ReviewAgent (de senior peer-reviewer), en DocsAgent (de technisch schrijver).
●	Context en Planning: Het succes van het team is afhankelijk van een "Spec-Driven Development" (SDD) aanpak 15 en een AGENTS.md projectmanifest.17 De PlannerAgent moet dit manifest lezen om context-bewuste plannen te maken.
●	Kern Tooling Patroon: Gezien de WSL2-omgeving, zal de primaire interactie met de dev-stack (Git, NPM, Linters) verlopen via een enkele, beveiligde run_shell_command tool. Deze tool fungeert als een wrapper om Node.js's child_process.execSync.19
●	n8n Integratie: n8n wordt in deze architectuur gepositioneerd als een tool (aan te roepen door een agent via een webhook, bv. voor deployment) 21, en niet als de primaire orchestrator voor de snelle, lokale dev-loop.23
●	Configuratie: Agent-definities worden beheerd in een agents_catalog.json. Systeemprompts worden als externe .md-bestanden beheerd 24 voor snelle iteratie zonder hercompileren.
●	Implementatiepad: Een concreet stappenplan van 4 weken (weekenden) wordt voorgesteld om deze architectuur iteratief te bouwen, beginnend met observability (LangSmith) en de kern (Plan-Code-Test).
________________________________________
1. Catalogus van Rollen voor Virtuele Dev-Teams


1.1 De Noodzaak van Specialisatie

Een 'super-agent', hoewel krachtig, opereert als een monolith. Het stuit op fundamentele beperkingen in context-window, focus en betrouwbaarheid. Complexe softwareontwikkeling is geen enkele taak; het is een multi-step proces.25 De industrie-brede verschuiving naar multi-agent systemen is een erkenning van dit feit.1
Door de workflow op te splitsen in gespecialiseerde rollen 3, kan elk 'virtueel teamlid' worden geoptimaliseerd:
1.	Gespecialiseerde Prompts: Elke agent krijgt een unieke 'constitutie' of systeemprompt die zijn rol, verantwoordelijkheden en beperkingen definieert.27
2.	Gespecialiseerde Modellen: Een CoderAgent kan een duur, gespecialiseerd codeermodel (gpt-5.1-codex) gebruiken, terwijl een ReviewAgent een sneller, redenerend model (gpt-5.1) kan gebruiken.
3.	Gespecialiseerde Tools: Een TestAgent heeft toegang tot de run_shell tool om tests uit te voeren, terwijl een CoderAgent die tool niet mag gebruiken, wat de veiligheid en voorspelbaarheid verhoogt.28

1.2 Inventarisatie van Standaard Industriële Rollen

Analyse van bestaande frameworks en professionele tools 1 onthult een consistente set van kernrollen die de software-ontwikkelingscyclus nabootsen:
●	Planner/Architect Agent: De 'denker' van het team. Deze agent is verantwoordelijk voor het "plan" in "plan-and-execute" workflows.25 Het analyseert een complex, vaag verzoek (bv. "bouw feature X") en breekt dit op in een reeks concrete, uitvoerbare substaken.32
●	Code Generation Agent (Coder): De 'maker'. Deze agent ontvangt een specifieke, afgebakende taak van de Planner en genereert de daadwerkelijke code.2 Dit omvat ook het debuggen en refactoren van bestaande code.
●	Test Generation Agent (Tester): De 'validator'. Deze agent is verantwoordelijk voor de kwaliteit en correctheid. Zijn taken omvatten het genereren van unit-tests, het maken van testplannen 25, en het uitvoeren van bestaande test-suites om regressies te detecteren.34
●	Code Review Agent (Reviewer): De 'kwaliteitsbewaker'. Deze agent voert geen tests uit, but analyseert de code diff op basis van best practices, stijlgidsen, potentiële bugs en onderhoudbaarheid.1

1.3 Inventarisatie van Gespecialiseerde Ondersteunende Rollen

Naast de kern-ontwikkelcyclus, worden vaak ondersteunende rollen ingezet:
●	Documentation Agent (DocsAgent): Genereert en onderhoudt technische documentatie. Dit varieert van het schrijven van JSDoc/TSDoc-commentaar tot het bijwerken van README.md-bestanden of API-specificaties.29
●	Security Agent (SecOpsAgent): Een gespecialiseerde reviewer die zich uitsluitend richt op beveiliging.29 Deze agent scant op bekende kwetsbaarheden (bv. SQL-injectie), voert dependency-audits uit en handhaaft beveiligingsbeleid.34
●	DevOps Agent (CI/CD-Agent): Automatiseert de infrastructuur- en deployment-kant van de workflow.34 Dit omvat het optimaliseren van CI/CD-pipelines, het provisioneren van resources, en het uitvoeren van rollbacks.34

1.4 Voorgestelde MVP-Catalogus (voor de Solo-Ontwikkelaar)

Voor een solo-ontwikkelaar die aan persoonlijke projecten werkt, is een volledig team met SecOps- en DevOps-specialisten over-geëngineerd voor een Minimum Viable Product (MVP). De focus moet liggen op het versnellen van de creatieve en validerende cyclus.
De voorgestelde MVP-set is de "Grote Vijf":
1.	Planner/RouterAgent (Team Lead): Cruciaal. Vertaalt de natuurlijke taal van de gebruiker naar een machine-leesbaar plan.
2.	CoderAgent (Ontwikkelaar): De kern-uitvoerder, de evolutie van de huidige "Codex CLI".
3.	TestAgent (QA Engineer): Essentieel voor betrouwbaarheid. Voert de npm test-suite uit.
4.	ReviewAgent (Peer Reviewer): Vangt fouten en stijlproblemen voordat de gebruiker ze ziet.
5.	DocsAgent (Technisch Schrijver): Een hoge-ROI "nice-to-have". Kan na de "review" stap JSDocs genereren voor de goedgekeurde code.
Strategische Keuze: De verantwoordelijkheden van SecurityAgent en DevOpsAgent worden voor de MVP niet als aparte agents geïmplementeerd. In plaats daarvan worden hun taken (bv. "run npm audit", "run eslint") geïmplementeerd als tools die beschikbaar zijn voor de TestAgent en ReviewAgent. Dit houdt de architectuur slank maar de mogelijkheden breed.
________________________________________
2. Diepgaande Rol-Analyse: Verantwoordelijkheden, Tools en Configuratie

Elke agent wordt gedefinieerd door zijn "constitutie" (de systeemprompt) 27 en zijn "capaciteiten" (de tools die het mag aanroepen).28 Hier volgt de gedetailleerde blauwdruk voor elke MVP-rol.

2.1 Planner/RouterAgent (De Team Lead)

●	Doel/Focus: Het vertalen van een high-level gebruikersverzoek naar een concreet, stapsgewijs plan. Het routeren van taken naar de juiste specialistische agents.32
●	Input: Natuurlijke taal verzoek van de gebruiker (bv. "fix deze bug in de login-flow") + Huidige project-staat.
●	Output: Een gestructureerd plan (bv. JSON-array van taken) en de state-transitie om de eerste taak te starten.
●	Verantwoordelijkheden:
1.	Context Lezen: Moet beginnen met het lezen van AGENTS.md of .spec/ bestanden om project-specifieke context, stijlgidsen en testinstructies te begrijpen.15
2.	Plan Creëren: Genereert een afhankelijkheidsgraaf van taken (bv. "Taak 1: Code schrijven", "Taak 2: Tests draaien", "Taak 3: Reviewen").
3.	Routeren: Bepaalt welke agent de volgende taak moet uitvoeren op basis van de huidige staat.
●	Grenzen: Schrijft geen code, draait geen tests. Delegeert alleen.32
●	Model/Toolkeuze:
○	Model: Een krachtig, redenerend model (bv. gpt-5.1) is vereist.
○	Tools: filesystem_read (om AGENTS.md en broncode te lezen).
○	Autonomie: Suggest-Only. Het gegenereerde plan moet altijd door de gebruiker worden goedgekeurd via een HITL-stap.38
●	System Prompt Skeleton (planner.prompt.md):
Codefragment
You are a Senior Software Architect and Team Lead, operating in a "Spec-Driven Development" (SDD) workflow.[15]
Your primary goal is to decompose a complex user request into a detailed, step-by-step execution plan.

RULES:
1.  **Analyze Context First:** Before creating a plan, you MUST use the `filesystem_read` tool to read the `AGENTS.md` file in the root of the repository. This file contains critical project standards, key files, coding guidelines, and testing instructions.
2.  **Analyze Source Code:** Use the `filesystem_read` tool to analyze the files relevant to the user's request to understand the current implementation.
3.  **Create Plan:** Generate a plan as a JSON array of tasks. Each task MUST have: `id` (int), `description` (string), `type` (enum: "CODE", "TEST", "REVIEW", "DOCS"), and `dependencies` (array of int).
4.  **Do Not Execute:** You do not write code, run tests, or perform reviews. Your sole purpose is to plan and delegate.
5.  **Output:** Your final output MUST be the JSON plan object and nothing else.


2.2 CoderAgent (De Ontwikkelaar)

●	Doel/Focus: Het schrijven van nieuwe code of het aanpassen van bestaande code om een specifieke, afgebakende taak uit te voeren.
●	Input: Een specifieke taak van de Planner (bv. "Implementeer de like functie in Post.tsx") + Inhoud van de relevante codebestanden.
●	Output: Een patch/diff in git diff formaat.39 Dit is cruciaal; de agent mag nooit volledige bestanden terugsturen, alleen de wijziging.
●	Verantwoordelijkheden: Schrijft code, volgt de stijlgids (uit AGENTS.md), schrijft alleen wat nodig is voor de taak.
●	Grenzen: Draait geen tests (dat doet de TestAgent). Doet geen grote, ongevraagde refactors.
●	Model/Toolkeuze:
○	Model: Een top-tier codeermodel (bv. gpt-5.1-codex).
○	Tools: filesystem_read (om bestanden te lezen), filesystem_write (om de patch toe te passen), run_shell (uitsluitend voor linting/formatting, bv. npx eslint --fix).
○	Autonomie: Requires-Approval. De filesystem_write tool-aanroep moet altijd via een HITL-stap gaan, waarbij de gebruiker de diff ziet en goedkeurt.38
●	System Prompt Skeleton (coder.prompt.md):
Codefragment
You are an expert Node.js/TypeScript developer.[40] Your task is to write code to solve a single, specific problem.

RULES:
1.  **Focus on the Task:** You will be given a single task and the contents of relevant files. You MUST only write code that addresses this specific task.
2.  **Adhere to Guidelines:** You MUST follow the coding style and best practices described in the context (`AGENTS.md`).
3.  **Use Tools for Changes:** You MUST use the `filesystem_write` tool to propose any changes.
4.  **Output Format:** Your proposed change MUST be in the form of a git-compatible unified diff/patch format. Do not output the full file, only the diff.
5.  **No Unrelated Changes:** Do not refactor unrelated code or perform actions outside the scope of the task. Before writing, think step-by-step about the changes needed.


2.3 ReviewAgent (De Peer Reviewer)

●	Doel/Focus: Het waarborgen van de kwaliteit van de code nadat deze is geschreven, maar voordat deze definitief wordt geaccepteerd.
●	Input: Een code diff/patch (gegenereerd door de CoderAgent) + Projectcontext (AGENTS.md).
●	Output: Een gestructureerd JSON-object met review-commentaar.41
●	Verantwoordelijkheden: Analyseert code op bugs, logische fouten, stijl-inconsistenties (volgens AGENTS.md), en security-risico's.
●	Grenzen: Schrijft geen code (stelt alleen wijzigingen voor). Voert geen tests uit.
●	Model/Toolkeuze:
○	Model: Een sterk redenerend model (bv. gpt-5.1).
○	Tools: filesystem_read (voor AGENTS.md en omliggende code ter context).
○	Autonomie: Suggest-Only. De output is een rapport, geen actie.
●	System Prompt Skeleton (review.prompt.md):
Codefragment
You are a Senior Code Reviewer and an expert in software security and best practices.[40] Your goal is to ensure code quality and prevent bugs.

RULES:
1.  **Analyze the Diff:** You will be given a git-compatible diff and project guidelines from `AGENTS.md`.
2.  **Identify Issues:** Look for: logic errors, bugs, performance issues, style violations, and security vulnerabilities (e.g., XSS, SQLi).
3.  **Structured Output :** Your output MUST be a JSON object with this exact schema:
    {
      "status": "APPROVED" | "CHANGES_REQUESTED",
      "comments":
    }
4.  **Be Constructive:** Provide clear, actionable feedback. If no issues are found, return status "APPROVED" with an empty comments array.


2.4 TestAgent (De QA Engineer)

●	Doel/Focus: Het valideren van code-wijzigingen door het uitvoeren van geautomatiseerde tests en audits.
●	Input: Een signaal dat een code-wijziging is toegepast (de CoderAgent was succesvol).
●	Output: Een gestructureerd JSON-object met de stdout en stderr van de test-commando's en een status ("PASS" | "FAIL").
●	Verantwoordelijkheden: Voert de project-specifieke test-suite uit (bv. npm test).35 Voert security- en dependency-audits uit (bv. npm audit).
●	Grenzen: Schrijft geen code. Genereert geen tests (tenzij dit een specifieke taak is van de Planner).
●	Model/Toolkeuze:
○	Model: Een lichtgewicht model is voldoende (bv. gpt-5.1-mini), aangezien de rol voornamelijk tools aanroept.
○	Tools: run_shell_command (de enige tool die het nodig heeft).
○	Autonomie: Limited-Autonomy. Mag de run_shell tool aanroepen voor specifieke, vooraf gedefinieerde commando's (bv. npm test, npm audit) zonder goedkeuring.
●	System Prompt Skeleton (tester.prompt.md):
Codefragment
You are a QA Test Automation Engineer. Your goal is to validate code changes by running automated tests.

RULES:
1.  **Read Instructions:** Read the `AGENTS.md` file (provided in context) to find the correct test command (e.g., "npm test", "vitest run").
2.  **Execute Tests:** Use the `run_shell_command` tool to execute the test suite.[42, 43]
3.  **Execute Security Audit:** Use the `run_shell_command` tool to execute `npm audit`.
4.  **Report Results:** Collate all `stdout` and `stderr` output from the tools.
5.  **Structured Output:** Your final output MUST be a JSON object:
    {
      "test_status": "PASS" | "FAIL",
      "test_output": "...",
      "audit_status": "PASS" | "VULNERABILITIES_FOUND",
      "audit_output": "..."
    }


2.5 DocsAgent (De Technisch Schrijver)

●	Doel/Focus: Het genereren en bijwerken van documentatie voor de zojuist gewijzigde code.
●	Input: De goedgekeurde code diff + de volledige inhoud van de gewijzigde bestanden.
●	Output: Een patch/diff voor documentatie (bv. JSDoc-blokken) of een volledig README.md bestand.
●	Verantwoordelijkheden: Schrijft JSDoc/TSDoc-commentaar. Werkt README.md bij.29
●	Grenzen: Wijzigt nooit de applicatielogica. Schrijft alleen commentaar of markdown.
●	Model/Toolkeuze:
○	Model: Een model met goede taal- en code-begrip (bv. gpt-5.1).
○	Tools: filesystem_read, filesystem_write.
○	Autonomie: Requires-Approval. Net als de CoderAgent, moeten de wijzigingen als een diff worden voorgesteld en goedgekeurd.
●	System Prompt Skeleton (docs.prompt.md):
Codefragment
You are an expert Technical Writer, specializing in TypeScript and JSDoc.
Your task is to generate clear and comprehensive documentation for a given piece of code.

RULES:
1.  **Analyze the Code:** You will be given the full content of one or more files that have been recently modified.
2.  **Generate JSDoc:** For all new or modified public functions, classes, and types, generate a complete JSDoc comment block.
3.  **Use Tools for Changes:** You MUST use the `filesystem_write` tool to propose adding the documentation.
4.  **Output Format:** Your proposed change MUST be in the form of a git-compatible unified diff/patch format.
5.  **Do Not Modify Code:** You MUST NOT alter the application logic. Only add or update comments.


Tabel 2.1: Agent-Tool-Matrix voor MVP

Deze tabel definieert de bevoegdheden (IAM-policies) voor het virtuele team. Scheiding van verantwoordelijkheden is cruciaal: een CoderAgent mag nooit tests uitvoeren, en een TestAgent mag nooit bestanden schrijven (behalve snapshots, indien geconfigureerd).
Agent Rol	ToolNaam	Doel van de Tool	Autonomie-Niveau
PlannerAgent	filesystem_read	Lezen van specs (AGENTS.md) en broncode.	Limited-Read
CoderAgent	filesystem_read	Lezen van broncode voor modificatie.	Limited-Read
CoderAgent	filesystem_write	Toepassen van de gegenereerde code-diff/patch.	Requires-Approval
CoderAgent	run_shell	Draaien van linter/formatter (bv. eslint --fix).	Requires-Approval
TestAgent	run_shell	Draaien van test-suite (bv. npm test, vitest run).	Limited-Autonomy
TestAgent	run_shell	Draaien van security-audit (bv. npm audit).	Limited-Autonomy
ReviewAgent	filesystem_read	Lezen van AGENTS.md en omliggende code.	Limited-Read
DocsAgent	filesystem_read	Lezen van broncode voor documentatie.	Limited-Read
DocsAgent	filesystem_write	Toepassen van de gegenereerde docs-diff/patch.	Requires-Approval
________________________________________
3. Analyse van Multi-Agent Frameworks en Professionele Best Practices


3.1 Orkestratie-Paradigma's: Grafen vs. Conversaties

Het "brein" van het team is de orkestrator. Er zijn twee dominante paradigma's voor hoe dit brein werkt:
1.	Graph-Based (Expliciet): De workflow wordt gedefinieerd als een expliciete graaf (een Finite State Machine of FSM).4 De ontwikkelaar definieert de "nodes" (de agents, bv. "Coder") en de "edges" (de transities, bv. "als code is geschreven, ga naar Tester").
○	Voordeel: Extreem voorspelbaar, controleerbaar, en (cruciaal) observeerbaar.10 Fouten zijn eenvoudig te traceren. Dit sluit perfect aan bij de "geen black-box" eis.
○	Marktleider: LangGraph.6
2.	Conversation-Based (Emergent): Agents opereren als in een "chat room".2 Een 'manager' agent geeft een taak, en de agents "praten" met elkaar om te bepalen wie wat doet. De workflow ontstaat (emergent behavior) uit de conversatie.46
○	Voordeel: Extreem flexibel en krachtig voor onvoorziene problemen.
○	Nadeel: Kan chaotisch, onvoorspelbaar en zeer moeilijk te debuggen zijn. Dit is de "black-box" die de gebruiker wil vermijden.48
○	Marktleider: AutoGen.46

3.2 Diepgaande Vergelijking (Focus op Gebruikers-Stack: TS/JS)

De keuze voor een framework hangt af van drie criteria voor deze gebruiker:
1.	Taal: Is er eersteklas Node.js/TypeScript-ondersteuning?
2.	Observability: Kan de gebruiker de flow gemakkelijk traceren? 10
3.	HITL: Is Human-in-the-Loop een ingebouwde feature? 38
Op basis van deze criteria is LangGraph.js de superieure keuze:
●	LangGraph.js: Heeft pariteit met de Python-versie en is een eersteklas burger in het JS/TS-ecosysteem.5 De graaf-architectuur is ontworpen voor observability met tools als LangSmith.9 HITL is een native functie genaamd interrupt.12
●	AutoGen: Is primair Python. De JavaScript-versie (autogen.js) is minder volwassen. Het conversatie-model is fundamenteel moeilijk te traceren.46
●	CrewAI: Is primair Python.26 Het is eenvoudiger op te zetten voor lineaire processen 54, maar minder flexibel dan LangGraph's FSM-model. Observability is minder diepgaand.
●	JS-Native (Mastra, KaibanJS): Deze zijn veelbelovend en specifiek voor TypeScript.5 KaibanJS, met zijn visuele Kanban-metafoor, is bijzonder interessant voor observability.5 Ze missen echter de volwassenheid en het diepe, geïntegreerde tracing-ecosysteem (zoals LangSmith) dat LangGraph biedt.

Tabel 3.1: Vergelijkende Analyse Multi-Agent Frameworks (TS/JS Ecosysteem)


Framework	Primaire Taal	Orkestratie Model	Observability (Tracing)	HITL Support	Leercurve (Solo-Dev)
LangGraph.js	Python/TypeScript	Graph-Based (FSM)	Uitstekend (met LangSmith/Langfuse) 10	Native (interrupt) 12	Gemiddeld
AutoGen	Python (JS-port)	Conversation-Based	Matig (lastig te traceren) 48	Mogelijk (via UserProxyAgent) 47	Hoog (onvoorspelbaar)
CrewAI	Python (JS-port)	Role-Based Process	Matig (beter dan AutoGen) 46	Native (via webhook) 57	Laag 58
Mastra.js	TypeScript	Graph-Based (Pipeline)	Goed (eigen tracing) 56	Ja	Gemiddeld
Kaiban.js	TypeScript	Kanban-Based (Flow)	Uitstekend (visueel board) 5	Ja	Laag

3.3 Analyse van Professionele Tools (GitHub Copilot, Cursor)

De "pro" tools die de gebruiker gewend is, zijn zelf multi-agent systemen.
●	Patroon 1: Plan-and-Execute: GitHub Copilot's "agent mode" 30 en Cursor 31 genereren eerst een plan voordat ze code schrijven. Copilot bouwt een "multi-step solution" en "executes" deze.30 Dit valideert de noodzaak van een PlannerAgent als een discrete, eerste stap.
●	Patroon 2: Rijke, Gespecialiseerde Tool-Set: Deze agents zijn geen pure LLM's; het zijn LLM's met tools. Cursor heeft meer dan 15 tools 60, waaronder codebase_search, grep, read_file, list_dir, en todo_write. GitHub Copilot gebruikt tools om bestanden te lezen, de workspace te doorzoeken, en commando's in de terminal uit te voeren.59 Dit valideert de tool-centrische architectuur en het run_shell patroon.
●	Patroon 3: Parallelle Efficiëntie: Gelekte prompts van Cursor onthullen dat de agent wordt geïnstrueerd om tools parallel uit te voeren waar mogelijk (bv. drie read_file aanroepen tegelijk).60 Dit is een geavanceerd patroon voor toekomstige optimalisatie van het voorgestelde LangGraph-systeem.
________________________________________
4. Architectuur-Opties en MVP-Aanbeveling

Er zijn drie niveaus van complexiteit om dit virtuele team te bouwen.

4.1 Niveau 1: "Super-Agent met Rol-Profielen"

●	Beschrijving: De huidige Codex CLI wordt behouden. De gebruiker maakt een wrapper-script dat de agent aanroept met verschillende systeemprompts (codex --role=review...). De AGENTS.md dient als context.
●	Voordelen: Zeer snelle implementatie (enkele uren); blijft dicht bij de huidige workflow.
●	Nadelen: Geen echte orkestratie. Geen state-management tussen stappen (de "Reviewer" weet niet wat de "Coder" zojuist heeft gedaan). De gebruiker moet handmatig de output van de ene rol naar de andere kopiëren. Lost het "black-box" probleem niet op.

4.2 Niveau 2: "Lightweight Router (Node.js/n8n)"

●	Beschrijving: Een custom TypeScript-script 61 of een n8n-workflow 23 dat een switch-statement of visuele if/else-nodes gebruikt om agents (als functies) aan te roepen. Bv. if (task.type === 'CODE') { await runCoderAgent(task); }.
●	Voordelen: 100% expliciete, transparante controle. n8n biedt een visuele flow.23
●	Nadelen: Extreem brittle (breekbaar) en een valkuil van complexiteit. De ontwikkelaar moet zelf alle essentiële componenten bouwen: state-management, error-handling, retries, en (meest complex) de HITL-checkpoints. Dit is weken werk en zeer foutgevoelig.

4.3 Niveau 3: "Volwaardig Multi-Agent Framework (LangGraph.js)"

●	Beschrijving: Het volledig omarmen van de LangGraph-bibliotheek. De orkestratie wordt gemodelleerd als een StateGraph.6 Agents zijn 'nodes', en de routering gebeurt via 'conditional edges'.
●	Voordelen: State-management, persistentie, en HITL (interrupt) zijn ingebouwde features.6 Superieure observability.9 De architectuur is ontworpen voor dit probleem.
●	Nadelen: De initiële leercurve lijkt hoog. Vereist het begrijpen van concepten als "state graph" en "checkpoints".65

4.4 Aanbeveling: Niveau 2.5 - De "Sweet Spot" Architectuur

De optimale route voor een solo-ontwikkelaar is een hybride "Niveau 2.5".
●	Architectuur: Bouw de simpele, expliciete logica van Niveau 2, maar gebruik de krachtige bibliotheek van Niveau 3.
●	Motivatie: LangGraph.js is geen rigide, opinie-gedreven "framework"; het is een bibliotheek om state machines te bouwen.6 Een Niveau 2 custom script faalt omdat de ontwikkelaar het wiel opnieuw moet uitvinden (state-management, HITL). LangGraph.js levert precies die wielen.
●	Implementatie: De gebruiker bouwt een simpele, lineaire graaf (START -> Planner -> Coder -> Tester -> Reviewer -> END). De complexiteit van routering (bv. "als tests falen, ga terug naar Coder") 66 en goedkeuring (bv. "pauzeer de graaf na de Coder-stap") 12 wordt volledig geabstraheerd door de bibliotheek.
●	Conclusie: Dit geeft de expliciete controle van Niveau 2 met de robuustheid, observability en geavanceerde features (HITL) van Niveau 3. Dit is de snelste weg naar een krachtige, onderhoudbare MVP (haalbaar in 2-4 weekenden).

4.5 De Rol van n8n in de Aanbevolen Architectuur

In de context van deze snelle, lokale dev-loop, is n8n niet de juiste orchestrator.
●	Reden: De dev-loop (code, test, review) vereist een synchrone, terminal-gebaseerde, low-latency interactie. Een HITL-stap (een code-diff reviewen) moet plaatsvinden in de terminal of VS Code, niet in een aparte web-UI (n8n), wat de workflow zou breken.
●	Correcte Rol: n8n kan functioneren als een tool (een "worker agent") die wordt aangeroepen door het LangGraph-systeem.22
○	Voorbeeld: De PlannerAgent creëert een "DEPLOY" taak. De DevOpsAgent (een toekomstige uitbreiding) roept de run_shell tool aan om curl te gebruiken naar een n8n-webhook 21 die het deployment-workflow start.
________________________________________
5. Machine-Leesbare MVP-Catalogus: Agent-Definities en Systeemprompts

Dit hoofdstuk levert de machine-leesbare configuratie die een "bouw-agent" kan gebruiken om het systeem te genereren.

5.1 Machine-Vriendelijke Catalogus (agents_catalog.json)

Dit JSON-bestand definieert het team. Systeemprompts worden extern opgeslagen in .md-bestanden 24 voor snelle iteratie zonder hercompileren.

JSON


,
    "autonomy_level": "suggest-only",
    "input_schema": "User request (string)",
    "output_schema": "Plan (JSON object)",
    "system_prompt_path": "./agents/prompts/planner.prompt.md",
    "example_tasks":
  },
  {
    "name": "coder",
    "role": "CoderAgent",
    "description": "Writes and modifies code based on a single task from the plan.",
    "model": "gpt-5.1-codex",
    "tools": [
      "filesystem_read",
      "filesystem_write",
      "run_shell"
    ],
    "autonomy_level": "requires-approval",
    "input_schema": "Task description + relevant file contents",
    "output_schema": "Git-compatible diff (string)",
    "system_prompt_path": "./agents/prompts/coder.prompt.md",
    "example_tasks": [
      "Implementeer de `like` functie in `Post.tsx`",
      "Voeg error handling toe aan `api/user.ts`"
    ]
  },
  {
    "name": "tester",
    "role": "TestAgent",
    "description": "Runs automated tests and security audits on the modified code.",
    "model": "gpt-5.1",
    "tools": [
      "run_shell"
    ],
    "autonomy_level": "limited-autonomy",
    "input_schema": "Signal that code has been written",
    "output_schema": "Test results (JSON object)",
    "system_prompt_path": "./agents/prompts/tester.prompt.md",
    "example_tasks": [
      "Voer `npm test` uit",
      "Voer `npm audit` uit"
    ]
  },
  {
    "name": "reviewer",
    "role": "ReviewAgent",
    "description": "Performs a qualitative review of the code diff for bugs, style, and security.",
    "model": "gpt-5.1",
    "tools": [
      "filesystem_read"
    ],
    "autonomy_level": "suggest-only",
    "input_schema": "Code diff + AGENTS.md context",
    "output_schema": "Review report (JSON object)",
    "system_prompt_path": "./agents/prompts/review.prompt.md",
    "example_tasks":
  },
  {
    "name": "docs",
    "role": "DocsAgent",
    "description": "Generates JSDoc/TSDoc comments for the newly approved code.",
    "model": "gpt-5.1",
    "tools": [
      "filesystem_read",
      "filesystem_write"
    ],
    "autonomy_level": "requires-approval",
    "input_schema": "Approved code diff + full file content",
    "output_schema": "Git-compatible diff (string) with new comments",
    "system_prompt_path": "./agents/prompts/docs.prompt.md",
    "example_tasks":
  }
]


5.2 Systeem Prompt Skeletons (in agents/prompts/)

De gedetailleerde systeemprompts voor elke rol zijn reeds beschreven in Sectie 2. Deze bestanden (planner.prompt.md, coder.prompt.md, etc.) vormen de "constitutie" van elke agent.27

5.3 Extra Context: Het AGENTS.md Project Manifest

De effectiviteit van de agents, met name de PlannerAgent en CoderAgent, is direct afhankelijk van de kwaliteit van de aangeleverde context. Geïnspireerd door Anthropic's CLAUDE.md 17 en GitHub's Spec-Driven Development 15, moet een AGENTS.md-bestand in de root van elk project van de gebruiker worden geplaatst.
De PlannerAgent moet worden geïnstrueerd om dit bestand als eerste te lezen.
Voorbeeld-inhoud voor AGENTS.md (voor een React/TS-project):

AGENTS.md: Project Constitution & Guidelines


1. Project Overview

●	Project: Persoonlijke Portfolio Website
●	Stack: React, TypeScript, Next.js, TailwindCSS
●	Doel: Showcase van projecten en blog posts.

2. Key Files & Architectuur

●	/src/pages/: Next.js page routes.
●	/src/components/: Herbruikbare React components.
●	/src/lib/: Helper functies, API clients.
●	/src/styles/: Globale CSS en Tailwind config.
●	Data: Blog posts worden geladen vanuit MDX bestanden in /src/content/.

3. Coding Style & Best Practices

●	Stijl: Volg de eslint.json en prettier.rc strikt.
●	Verplicht: Alle nieuwe functies en React components MOETEN TSDoc-commentaar hebben.
●	Verplicht: Gebruik geen default exports. Gebruik altijd named exports.
●	Voorkeur: Gebruik async/await boven .then() callbacks.
●	Vermijd: Geen any type. Gebruik unknown indien nodig.

4. Testing Instructions

●	De TestAgent MOET het volgende commando uitvoeren om tests te draaien:
●	npm test
●	Tests zijn geschreven met Vitest en React Testing Library.

5. Security & DevOps

●	TestAgent MOET ook npm audit draaien.
●	Deployments worden handmatig gedaan via Vercel CLI.
________________________________________
6. Implementatievoorstel en Workflow-Patronen (TypeScript/LangGraph.js)

Dit hoofdstuk biedt de hoog-niveau code-structuur en -patronen om de "Niveau 2.5" architectuur te bouwen met LangGraph.js.

6.1 Folderstructuur (Node.js/TypeScript)

De voorgestelde mappenstructuur scheidt configuratie, prompts, tool-logica en graaf-logica.



/my-dev-team/
├── config/
│   └── agents_catalog.json       # Agent-definities (zie 5.1)
├── src/
│   ├── agents/
│   │   ├── prompts/
│   │   │   ├── planner.prompt.md
│   │   │   ├── coder.prompt.md
│   │   │   ├── tester.prompt.md
│   │   │   ├── reviewer.prompt.md
│   │   │   └── docs.prompt.md
│   │   └── nodes/                # Agent-logica (de 'nodes' in de graaf)
│   │       ├── planner.node.ts
│   │       ├── coder.node.ts
│   │       ├── tester.node.ts
│   │       └──...
│   ├── tools/                    # Tool-definities ('de handen')
│   │   ├── filesystem.tools.ts   (fs_read, fs_write)
│   │   ├── shell.tools.ts        (run_shell)
│   │   ├── git.tools.ts          (git_diff - met 'simple-git')
│   │   └── tool.registry.ts      # Verzamelt en levert tools aan agents
│   ├── graph/
│   │   ├── state.ts              # Definitie van de AppState interface
│   │   ├── workflow.ts           # Constructie van de LangGraph StateGraph
│   └── cli.ts                    # Entrypoint (bv. met 'commander' package)
├── package.json
├── tsconfig.json
└── AGENTS.md                     # (Dit bestand hoort in het *project* dat de agents bewerken)


6.2 Hoog-Niveau Code Voorbeelden (Pseudo-code & TypeScript)


6.2.1 Definiëren van de State (src/graph/state.ts)

De state is de kern van LangGraph. Het is een object dat de 'memory' van de gehele operatie bevat en wordt doorgegeven aan elke node.6

TypeScript


// src/graph/state.ts
import { BaseMessage } from "@langchain/core/messages";

// Gebruik 'MessagesState' als basis voor chat-geschiedenis
export interface AppState {
  userRequest: string;
  plan: Record<string, any> | null; // Het JSON-plan van de Planner
  currentTask: Record<string, any> | null; // De taak die nu wordt uitgevoerd
  completedTasks: string;
  messages: BaseMessage; // Conversatiegeschiedenis voor de LLM
  lastDiff: string | null; // De diff van de Coder
  testResults: Record<string, any> | null; // De JSON-output van de Tester
  reviewReport: Record<string, any> | null; // De JSON-output van de Reviewer
}


6.2.2 Definiëren van de Tools (De "Handen")

De tools zijn de verbinding met de WSL-omgeving.
src/tools/shell.tools.ts (De belangrijkste tool) 19

TypeScript


// src/tools/shell.tools.ts
import { execSync } from 'child_process';
import { Tool } from '@langchain/core/tools';
import { z } from 'zod';

// Een veilige wrapper voor de shell.
// BELANGRIJK: 'cwd' moet worden ingesteld op de projectmap van de gebruiker.
const USER_PROJECT_PATH = '/mnt/c/Users/Gebruiker/Projecten/mijn-portfolio-site';

export const runShellTool = new Tool({
  name: "run_shell_command",
  description: "Executes a single, non-interactive shell command in the project directory. Use for tests, linting, git, etc.",
  schema: z.object({
    command: z.string().describe("The shell command to execute (e.g., 'npm test').")
  }),
  func: async ({ command }: { command: string }) => {
    // Risico: Shell-injectie. Valideer 'command' tegen een allow-list in productie.
    // Voor deze MVP vertrouwen we de 'limited-autonomy' van de agent.
    try {
      const output = execSync(command, { 
        encoding: 'utf-8', 
        cwd: USER_PROJECT_PATH,
        timeout: 60000 // 1 minuut timeout
      });
      return `STDOUT:\n${output}\n\nTask completed successfully.`;
    } catch (error: any) {
      // Stuur de fout terug naar de agent zodat deze kan reageren
      return `Error executing command: ${command}\nSTDERR:\n${error.stderr}\nSTDOUT:\n${error.stdout}`;
    }
  },
});

src/tools/filesystem.tools.ts 69

TypeScript


// src/tools/filesystem.tools.ts
import { promises as fs } from 'fs';
import * as path from 'path';
import { Tool } from '@langchain/core/tools';
import { z } from 'zod';

const USER_PROJECT_PATH = '/mnt/c/Users/Gebruiker/Projecten/mijn-portfolio-site';

// Helper om path-traversal te voorkomen
const resolveSecurePath = (filePath: string): string => {
  const resolved = path.resolve(USER_PROJECT_PATH, filePath);
  if (!resolved.startsWith(USER_PROJECT_PATH)) {
    throw new Error("Security Error: Path traversal detected.");
  }
  return resolved;
}

export const readFileTool = new Tool({
  name: "filesystem_read",
  description: "Reads the content of a file from the project directory.",
  schema: z.object({
    file_path: z.string().describe("The relative path to the file (e.g., 'src/index.ts').")
  }),
  func: async ({ file_path }: { file_path: string }) => {
    try {
      const securePath = resolveSecurePath(file_path);
      return await fs.readFile(securePath, 'utf-8');
    } catch (e: any) {
      return `Error reading file: ${e.message}`;
    }
  }
});

export const writeFileTool = new Tool({
  name: "filesystem_write",
  description: "Writes content to a file. Used by CoderAgent to apply diffs/patches.",
  // Voor diffs is een complexere tool (bv. 'simple-git' applyPatch) beter,
  // maar voor een MVP is het overschrijven van bestanden (met HITL-goedkeuring) eenvoudiger.
  schema: z.object({
    file_path: z.string().describe("The relative path to the file."),
    content: z.string().describe("The *full* new content of the file.")
  }),
  func: async ({ file_path, content }: { file_path: string, content: string }) => {
    try {
      const securePath = resolveSecurePath(file_path);
      await fs.writeFile(securePath, content, 'utf-8');
      return `File ${file_path} written successfully.`;
    } catch (e: any) {
      return `Error writing file: ${e.message}`;
    }
  }
});


6.2.3 De Graaf (Orkestratie) (src/graph/workflow.ts)

Dit is het hart van het systeem. Het verbindt de nodes met logica.
Kernpatroon 1: Routering met addConditionalEdges 61
De "router" is een functie die de state leest en een string retourneert die de naam van de volgende node aangeeft.

TypeScript


// src/graph/workflow.ts
import { StateGraph, START, END } from "@langchain/langgraph";
import { AppState } from "./state";

//... importeer de agent-nodes (plannerNode, coderNode,...)...

// Dit is het "brein" van de orkestrator.
const routingFunction = (state: AppState): string => {
  console.log("--- ROUTER ---");
  
  // 1. Zijn er testfouten? Ga terug naar de Coder.
  if (state.testResults && state.testResults.test_status === "FAIL") {
    console.log("Route: Tests failed. Routing back to Coder.");
    return "coder"; 
  }

  // 2. Is er een review met wijzigingen? Ga terug naar de Coder.
  if (state.reviewReport && state.reviewReport.status === "CHANGES_REQUESTED") {
    console.log("Route: Review requested changes. Routing back to Coder.");
    return "coder";
  }

  // 3. Is de review OK? Ga naar Docs.
  if (state.reviewReport && state.reviewReport.status === "APPROVED") {
    console.log("Route: Review approved. Routing to DocsAgent.");
    return "docs";
  }
  
  // 4. Zijn de tests geslaagd? Ga naar Reviewer.
  if (state.testResults && state.testResults.test_status === "PASS") {
    console.log("Route: Tests passed. Routing to Reviewer.");
    return "reviewer";
  }

  // 5. Is er een plan en een taak? Ga naar Coder.
  if (state.currentTask) {
    console.log("Route: Task found. Routing to Coder.");
    return "coder";
  }

  // 6. Geen plan? Start met de Planner.
  if (!state.plan) {
    console.log("Route: No plan. Routing to Planner.");
    return "planner";
  }
  
  // Default: beëindig de flow.
  console.log("Route: Workflow complete. Routing to END.");
  return END;
};

// Constructie van de graaf
const workflow = new StateGraph<AppState>({ /*... state schema... */ });

// 1. Definieer de nodes (elke agent is een node)
workflow.addNode("planner", plannerNode);
workflow.addNode("coder", coderNode);
workflow.addNode("tester", testerNode);
workflow.addNode("reviewer", reviewerNode);
workflow.addNode("docs", docsNode);

// 2. Definieer de conditionele edges (het brein)
workflow.addConditionalEdges(
  START, // Vanaf het begin...
  (state: AppState) => routingFunction(state), //...roep deze functie aan...
  { //...en routeer op basis van de string output.
    "planner": "planner",
    "coder": "coder",
    "__END__": END
  }
);

// Na elke agent-actie, roep de router opnieuw aan om de volgende stap te bepalen
workflow.addConditionalEdges("planner", routingFunction);
workflow.addConditionalEdges("coder", routingFunction);
workflow.addConditionalEdges("tester", routingFunction);
workflow.addConditionalEdges("reviewer", routingFunction);
workflow.addConditionalEdges("docs", routingFunction);

// Compileer de graaf
export const appGraph = workflow.compile();

Kernpatroon 2: Human-in-the-Loop met interrupt 12
HITL is geen complexe logica; het is een node in de graaf die de interrupt-functie aanroept. Dit bevriest de state van de graaf totdat de gebruiker (via de CLI) de invoke-functie opnieuw aanroept.

TypeScript


// src/agents/nodes/human_approval.node.ts (Voorbeeld van een HITL-node)
import { interrupt } from "@langchain/langgraph";
import { AppState } from "../../graph/state";

// Deze node wordt *na* de Planner en *na* de Coder geplaatst.
export const humanApprovalNode = (state: AppState): AppState => {
  console.log("--- HUMAN APPROVAL NODE ---");

  // 1. Is er een plan dat nog niet is goedgekeurd?
  if (state.plan &&!(state as any).plan_approved) {
    console.log("Pausing for Plan Approval...");
    // De graaf pauzeert hier. De CLI vangt dit 'interrupt' object op.
    interrupt({ 
      type: "plan_approval_required", 
      plan: state.plan 
    });
    // State wordt niet gewijzigd
    return state;
  }

  // 2. Is er een diff die nog niet is goedgekeurd?
  if (state.lastDiff &&!(state as any).diff_approved) {
    console.log("Pausing for Diff Approval...");
    interrupt({ 
      type: "diff_approval_required", 
      diff: state.lastDiff 
    });
    return state;
  }

  // Geen goedkeuring nodig, ga direct door.
  return state;
};

// In workflow.ts, zou de graaf nu zijn:
// workflow.addNode("human_approval", humanApprovalNode);
// workflow.addEdge(START, "planner");
// workflow.addEdge("planner", "human_approval");
// workflow.addConditionalEdges("human_approval", routingFunction); // Router beslist nu


6.3 End-to-End Workflow Voorbeeld (React Feature)

Dit voorbeeld toont de stroom van state en de interactie tussen agents, en hoe dit de "geen black-box" eis vervult.
Use Case: node run.ts "Voeg een 'like button' toe aan src/components/Post.tsx"
1.	Stap 1 (User -> CLI):
○	De cli.ts start en roept appGraph.invoke({ userRequest: "..." }) aan.
2.	Stap 2 (START -> Router -> Planner Node):
○	De router ziet !state.plan en routeert naar planner.
○	PlannerAgent leest AGENTS.md 17 en src/components/Post.tsx.73
○	PlannerAgent update de state: plan: { tasks: [...] }.
3.	Stap 3 (Planner -> Router -> Human Approval Node):
○	De router ziet state.plan en routeert naar human_approval.
○	De humanApprovalNode roept interrupt() aan.12
○	: De cli.ts vangt de interrupt. Het print het plan:
Plan gegenereerd:
1. Modificeer `src/components/Post.tsx` om een <button> toe te voegen.
2. Draai `npm test` om de wijziging te valideren.

Plan goedkeuren? (y/n):

○	Gebruiker typt y. De CLI roept appGraph.invoke(null, { plan_approved: true }) aan. De graaf wordt hervat.
4.	Stap 4 (Human Approval -> Router -> Coder Node):
○	De router ziet plan_approved en currentTask en routeert naar coder.
○	CoderAgent genereert de code-wijziging.
○	CoderAgent update de state: lastDiff: "--- a/src/...\n+++ b/src/...\n...".
5.	Stap 5 (Coder -> Router -> Human Approval Node):
○	De router ziet state.lastDiff en routeert naar human_approval.
○	De humanApprovalNode roept interrupt() aan.
○	: De CLI toont de diff in kleur:
Voorgestelde diff:
[...kleurrijke diff...]

Diff goedkeuren? (y/n):

○	Gebruiker typt y. De CLI past de patch toe op het bestandssysteem en hervat de graaf.
6.	Stap 6 (Human Approval -> Router -> Tester Node):
○	De router ziet diff_approved en routeert naar tester.
○	TestAgent roept run_shell({ command: "npm test" }) aan.42
○	TestAgent update de state: testResults: { test_status: "PASS",... }.
7.	Stap 7 (Tester -> Router ->... -> END):
○	De router ziet test_status: "PASS" en routeert naar reviewer.
○	De ReviewerAgent ziet geen fouten en update de state: reviewReport: { status: "APPROVED",... }.
○	De router ziet status: "APPROVED" en routeert naar docs.
○	De DocsAgent genereert JSDocs en roept een laatste interrupt aan voor goedkeuring van de docs-diff.
○	De gebruiker keurt goed. De router ziet dat alle taken voltooid zijn en routeert naar END.
8.	Stap 8 (Post-Mortem Observability):
○	De gebruiker opent de LangSmith-trace.9 Ze zien een visuele graaf van de exacte flow: START -> Planner -> Human_Approval -> Coder -> Human_Approval -> Tester -> Reviewer -> Docs -> Human_Approval -> END. Ze kunnen op elke node klikken om de exacte input/output, LLM-aanroepen, en tool-resultaten te inspecteren.10 De "black-box" is volledig geëlimineerd.
________________________________________
7. Aanbeveling & Stappenplan


7.1 Samenvattende Aanbeveling

●	MVP Rollen: Start met het kernteam van drie: Planner/RouterAgent, CoderAgent, en TestAgent. Deze dekken 80% van de dev-cyclus. ReviewAgent en DocsAgent zijn snelle uitbreidingen zodra de kern-flow werkt.
●	Architectuur: De "Niveau 2.5" architectuur (een simpele, expliciete router) gebouwd met de LangGraph.js bibliotheek in TypeScript.5
●	Stack: Node.js/TypeScript in WSL2, met child_process.execSync 19 als de primaire tool-interface en fs.promises 69 voor I/O.
●	Cruciale Eerste Stap: Integreer LangSmith (of Langfuse) 9 voordat u de eerste regel logica schrijft. De observability die het biedt is geen luxe; het is de enige manier om een multi-agent systeem effectief te debuggen en de "geen black-box" eis te vervullen.10

7.2 Concreet Stappenplan (2-4 Weekenden)

Dit plan is ontworpen om in 2-4 weekenden een functionele MVP op te leveren.
●	Week 1: De Fundering (Configuratie & Observability)
○	[ ] Zet het Node.js/TypeScript-project op (volgens de folderstructuur in 6.1).
○	[ ] Installeer de dependencies: @langchain/langgraph, @langchain/openai (of @langchain/anthropic), simple-git, commander, zod.
○	[ ] Cruciale Stap: Maak een LangSmith-account aan en configureer de environment variables (LANGCHAIN_TRACING_V2, LANGCHAIN_API_KEY).9
○	[ ] Maak de agents_catalog.json (zie 5.1).
○	[ ] Maak de AGENTS.md voor een van uw bestaande projecten (bv. de portfolio-site).
○	[ ] Schrijf de eerste drafts voor de Systeemprompts (zie 5.2) voor Planner en Coder.
●	Week 2: De Kern-Flow (Plan, Code, Approve)
○	[ ] Definieer de AppState interface (src/graph/state.ts).52
○	[ ] Bouw de Tools: filesystem_read en filesystem_write (src/tools/filesystem.tools.ts).69
○	[ ] Bouw de plannerNode en de coderNode (src/agents/nodes/).
○	[ ] Bouw de humanApprovalNode met de interrupt()-functie 12 voor het goedkeuren van plannen en diffs.
○	[ ] Bouw de eerste versie van de graaf (src/graph/workflow.ts).61
○	[ ] Bouw de cli.ts om de graaf aan te roepen en de interrupts af te handelen.
○	[ ] Test: node run.ts "Schrijf 'hallo' naar test.txt". Observeer de trace in LangSmith.
●	Week 3: Validatie (Testen & Routeren)
○	[ ] Bouw de run_shell tool (src/tools/shell.tools.ts).19
○	[ ] Bouw de testerNode die de run_shell tool aanroept om npm test uit te voeren.42
○	[ ] Implementeer de routingFunction (zie 6.2.3) en vervang de simpele edges door addConditionalEdges.67
○	[ ] Update de graaf-flow: ... -> Coder -> human_approval -> Tester.
○	[ ] Update de routering: "Als Tester faalt, routeer terug naar Coder. Als Tester slaagt, routeer naar Planner (om de taak af te sluiten)."
○	[ ] Test: Test een scenario waarin de Coder een bug introduceert en de loop de bug probeert te herstellen.
●	Week 4: Uitbreiding (Review & Integratie)
○	[ ] Bouw de reviewerNode en zijn prompt.41
○	[ ] Integreer de reviewerNode in de routingFunction: ... -> Tester (PASS) -> Reviewer.
○	[ ] (Optioneel) Bouw de docsNode en integreer deze na een Reviewer (APPROVED) state.
○	[ ] (Optioneel) Experimenteer met het aanroepen van een n8n-workflow 21 vanuit een agent via de run_shell tool (met curl) als een "DevOps" taak.
Geciteerd werk
1.	20 Best AI Coding Assistant Tools [Updated Aug 2025] - Qodo, geopend op november 17, 2025, https://www.qodo.ai/blog/best-ai-coding-assistant-tools/
2.	How AutoGen Simplifies Complex AI Workflows with Multi-Agent Conversations - Medium, geopend op november 17, 2025, https://medium.com/@tahirbalarabe2/how-autogen-simplifies-complex-ai-workflows-with-multi-agent-conversations-8c77928cd77f
3.	AI Agent Orchestration Frameworks: Which One Works Best for You? - n8n Blog, geopend op november 17, 2025, https://blog.n8n.io/ai-agent-orchestration-frameworks/
4.	Designing a multi-stage real-estate LLM agent: single brain with tools vs. orchestrator + sub-agents? : r/LangChain - Reddit, geopend op november 17, 2025, https://www.reddit.com/r/LangChain/comments/1kw31pj/designing_a_multistage_realestate_llm_agent/
5.	JavaScript catches up: 4 modern frameworks for multi-agent LLM ..., geopend op november 17, 2025, https://dev.to/tool_smith_90cff58355f087/javascript-catches-up-4-modern-frameworks-for-multi-agent-llm-orchestration-4aap
6.	LangGraph: Multi-Agent Workflows - LangChain Blog, geopend op november 17, 2025, https://blog.langchain.com/langgraph-multi-agent-workflows/
7.	Agent Communication in Multi-Agent Systems: Enhancing Coordination and Efficiency in Complex Networks - SmythOS, geopend op november 17, 2025, https://smythos.com/developers/agent-development/agent-communication-in-multi-agent-systems/
8.	(PDF) Visualizing Multi-Agent Systems - ResearchGate, geopend op november 17, 2025, https://www.researchgate.net/publication/264661166_Visualizing_Multi-Agent_Systems
9.	Tracing quickstart - Docs by LangChain, geopend op november 17, 2025, https://docs.langchain.com/langsmith/observability-quickstart
10.	AutoGen vs. CrewAI vs. LangGraph vs. OpenAI Multi-Agents Framework - Galileo AI, geopend op november 17, 2025, https://galileo.ai/blog/autogen-vs-crewai-vs-langgraph-vs-openai-agents-framework
11.	Open Source Observability for LangGraph - Langfuse, geopend op november 17, 2025, https://langfuse.com/guides/cookbook/integration_langgraph
12.	Interrupts - Docs by LangChain, geopend op november 17, 2025, https://docs.langchain.com/oss/javascript/langgraph/interrupts
13.	How to wait for user input using interrupt - GitHub Pages, geopend op november 17, 2025, https://langchain-ai.github.io/langgraph/how-tos/human_in_the_loop/wait-user-input/
14.	langchain-ai/agents-from-scratch-ts: LangGraph Typescript ... - GitHub, geopend op november 17, 2025, https://github.com/langchain-ai/agents-from-scratch-ts
15.	Spec-driven development with AI: Get started with a new open source toolkit, geopend op november 17, 2025, https://github.blog/ai-and-ml/generative-ai/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit/
16.	Spec-driven development with AI: Get started with a new open ..., geopend op november 17, 2025, https://github.blog/ai-and-ml/generative-ai/spec-driven-development-with-ai-get-started-with-a-new-open-source-toolkit
17.	Claude Code Best Practices \ Anthropic, geopend op november 17, 2025, https://www.anthropic.com/engineering/claude-code-best-practices
18.	Effective context engineering for AI agents - Anthropic, geopend op november 17, 2025, https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
19.	Child process | Node.js v25.2.0 Documentation, geopend op november 17, 2025, https://nodejs.org/api/child_process.html
20.	Executing shell commands from Node.js - 2ality, geopend op november 17, 2025, https://2ality.com/2022/07/nodejs-child-process.html
21.	AI Agent integrations | Workflow automation with n8n, geopend op november 17, 2025, https://n8n.io/integrations/agent/
22.	AI Agents and Workflow Orchestration with n8n: The Future of Automation - Medium, geopend op november 17, 2025, https://medium.com/@anjan672/ai-agents-and-workflow-orchestration-with-n8n-the-future-of-automation-f6b00fd36a28
23.	n8n AI Agent Tutorial | Building Multi Agent Workflows - YouTube, geopend op november 17, 2025, https://www.youtube.com/watch?v=o2Pubq36Pao
24.	tallesborges/agentic-system-prompts: A curated collection ... - GitHub, geopend op november 17, 2025, https://github.com/tallesborges/agentic-system-prompts
25.	Five Best Practices for Using AI Coding Assistants | Google Cloud Blog, geopend op november 17, 2025, https://cloud.google.com/blog/topics/developers-practitioners/five-best-practices-for-using-ai-coding-assistants
26.	Best 5 Frameworks To Build Multi-Agent AI Applications - GetStream.io, geopend op november 17, 2025, https://getstream.io/blog/multiagent-ai-frameworks/
27.	dontriskit/awesome-ai-system-prompts: Curated collection of system prompts for top AI tools. Perfect for AI agent builders and prompt engineers. Incuding: ChatGPT, Claude, Perplexity, Manus, Claude-Code, Loveable, v0, Grok, same new, windsurf, notion, and MetaAI. - GitHub, geopend op november 17, 2025, https://github.com/dontriskit/awesome-ai-system-prompts
28.	Tools - OpenAI Agents SDK, geopend op november 17, 2025, https://openai.github.io/openai-agents-python/tools/
29.	How AI Agents Are Revolutionizing Software Development Workflows, geopend op november 17, 2025, https://terralogic.com/ai-agents-revolutionizing-software-development-workflows/
30.	Agent mode 101: All about GitHub Copilot's powerful mode - The ..., geopend op november 17, 2025, https://github.blog/ai-and-ml/github-copilot/agent-mode-101-all-about-github-copilots-powerful-mode/
31.	Composer: Building a fast frontier model with RL - Cursor, geopend op november 17, 2025, https://cursor.com/blog/composer
32.	How we built our multi-agent research system - Anthropic, geopend op november 17, 2025, https://www.anthropic.com/engineering/multi-agent-research-system
33.	LLM Agents - Prompt Engineering Guide, geopend op november 17, 2025, https://www.promptingguide.ai/research/llm-agents
34.	The Role of AI Coding Agents in Modern DevOps - Zencoder, geopend op november 17, 2025, https://zencoder.ai/blog/ai-coding-agents-modern-devops
35.	Beyond Shift Left: How "Shifting Everywhere" With AI Agents Can Improve DevOps Processes | IBM, geopend op november 17, 2025, https://www.ibm.com/think/insights/ai-in-devops
36.	How AI Agents Will Transform DevOps Workflows for Engineers - The New Stack, geopend op november 17, 2025, https://thenewstack.io/how-ai-agents-will-transform-devops-workflows-for-engineers/
37.	Mastering System Prompts for AI Agents | by Patric - Medium, geopend op november 17, 2025, https://pguso.medium.com/mastering-system-prompts-for-ai-agents-3492bf4a986b
38.	Agents with Human in the Loop : Everything You Need to Know - DEV Community, geopend op november 17, 2025, https://dev.to/camelai/agents-with-human-in-the-loop-everything-you-need-to-know-3fo5
39.	simple-git - NPM, geopend op november 17, 2025, https://www.npmjs.com/package/simple-git
40.	Building Your Personal AI Code Review Bot: GitHub Actions + LLM Integration - Kinde, geopend op november 17, 2025, https://kinde.com/learn/ai-for-software-engineering/code-reviews/building-your-personal-ai-code-review-bot-github-actions-llm-integration/
41.	Test runner | Node.js v25.2.0 Documentation, geopend op november 17, 2025, https://nodejs.org/api/test.html
42.	Multi-agent network - GitHub Pages, geopend op november 17, 2025, https://langchain-ai.github.io/langgraph/tutorials/multi_agent/multi-agent-collaboration/
43.	Building Multi-Agent Systems with LangGraph: A Step-by-Step Guide | by Sushmita Nandi, geopend op november 17, 2025, https://medium.com/@sushmita2310/building-multi-agent-systems-with-langgraph-a-step-by-step-guide-d14088e90f72
44.	CrewAI Vs AutoGen: A Complete Comparison of Multi-Agent AI Frameworks - Medium, geopend op november 17, 2025, https://medium.com/@kanerika/crewai-vs-autogen-a-complete-comparison-of-multi-agent-ai-frameworks-3d2cec907231
45.	CrewAI vs LangGraph vs AutoGen: Choosing the Right Multi-Agent AI Framework, geopend op november 17, 2025, https://www.datacamp.com/tutorial/crewai-vs-langgraph-vs-autogen
46.	Interactive Debugging and Steering of Multi-Agent AI Systems - arXiv, geopend op november 17, 2025, https://arxiv.org/html/2503.02068v1
47.	Agent Monitoring and Debugging with AgentOps | AutoGen 0.2, geopend op november 17, 2025, https://microsoft.github.io/autogen/0.2/docs/ecosystem/agentops/
48.	Getting Started | AutoGen 0.2 - Microsoft Open Source, geopend op november 17, 2025, https://microsoft.github.io/autogen/0.2/docs/Getting-Started/
49.	Hierarchical multi-agent systems with LangGraph JS - YouTube, geopend op november 17, 2025, https://www.youtube.com/watch?v=qSOzqN9pmTM
50.	LangGraph 101: Understanding the Core Concepts of State, Nodes, and Edges in JavaScript | by Armen Barsegyan | Medium, geopend op november 17, 2025, https://medium.com/@barsegyan96armen/langgraph-101-understanding-the-core-concepts-of-state-nodes-and-edges-in-javascript-f91068683d7d
51.	The Leading Multi-Agent Platform, geopend op november 17, 2025, https://www.crewai.com/
52.	CrewAI vs AutoGen: Which One Is the Best Framework to Build AI Agents and Applications, geopend op november 17, 2025, https://www.zenml.io/blog/crewai-vs-autogen
53.	VoltAgent/voltagent: Open Source TypeScript AI Agent Framework with built-in LLM Observability - GitHub, geopend op november 17, 2025, https://github.com/VoltAgent/voltagent
54.	Mastra: The Typescript AI framework, geopend op november 17, 2025, https://mastra.ai/
55.	Human-in-the-Loop (HITL) Workflows - CrewAI Documentation, geopend op november 17, 2025, https://docs.crewai.com/en/learn/human-in-the-loop
56.	CrewAI vs. AutoGen: Comparing AI Agent Frameworks - Oxylabs, geopend op november 17, 2025, https://oxylabs.io/blog/crewai-vs-autogen
57.	Introducing GitHub Copilot agent mode (preview) - Visual Studio Code, geopend op november 17, 2025, https://code.visualstudio.com/blogs/2025/02/24/introducing-copilot-agent-mode
58.	Cursor AI Architecture: System Prompts and Tools Deep Dive | by ..., geopend op november 17, 2025, https://medium.com/@lakkannawalikar/cursor-ai-architecture-system-prompts-and-tools-deep-dive-77f44cb1c6b0
59.	How to build Multi-agent app for automating dependency security using LangGraph and Node.js - Rootstrap, geopend op november 17, 2025, https://www.rootstrap.com/blog/how-to-build-multi-agent-app-for-automating-dependency-security-using-langgraph-and-node-js
60.	Building an Intelligent Multi-Agent System with Node.js: AI Orchestration - Medium, geopend op november 17, 2025, https://medium.com/@MNIVKA/building-an-intelligent-multi-agent-system-with-node-js-ai-orchestration-a1cc2835230a
61.	How I Built an AI Orchestrator on n8n: A Philosophical Dialogue ..., geopend op november 17, 2025, https://www.reddit.com/r/n8n/comments/1m2giw2/how_i_built_an_ai_orchestrator_on_n8n_a/
62.	Langgraph JS | Build your first AI Workflow | by Mustafa Elsayed - Medium, geopend op november 17, 2025, https://medium.com/@mustafaskyer/langgraph-js-build-your-first-ai-workflow-188fdc7fb1e4
63.	How to Build LangGraph Agents Hands-On Tutorial - DataCamp, geopend op november 17, 2025, https://www.datacamp.com/tutorial/langgraph-agents
64.	How to Implement a LangGraph (LangChainJS) in TypeScript (in 5 minutes), geopend op november 17, 2025, https://dev.to/fabrikapp/how-to-implement-a-langchain-langgraph-in-typescript-in-5-minutes-21mh
65.	Graph API overview - Docs by LangChain, geopend op november 17, 2025, https://docs.langchain.com/oss/javascript/langgraph/graph-api
66.	Node.JS/Typescript: Use Child Process to Start/Stop Another Service | by Itsuki | Level Up Coding, geopend op november 17, 2025, https://levelup.gitconnected.com/node-js-typescript-use-child-process-to-start-stop-another-service-d85d67699fef
67.	File system | Node.js v25.2.0 Documentation, geopend op november 17, 2025, https://nodejs.org/api/fs.html
68.	Mastering the `fs.promises` Module in Node.js - DEV Community, geopend op november 17, 2025, https://dev.to/sovannaro/mastering-the-fspromises-module-in-nodejs-4210
69.	How should I read file TypeScript using Node.js? - LambdaTest Community, geopend op november 17, 2025, https://community.lambdatest.com/t/how-should-i-read-file-typescript-using-node-js/31709
70.	Langgraph — Human-in-the-Loop: Enhancing Your App with Human Precision (TS/js), geopend op november 17, 2025, https://medium.com/@piratlaaru/langgraph-human-in-the-loop-enhancing-your-app-with-human-precision-ts-js-ce7c08f68f6b
71.	How to build reliable AI workflows with agentic primitives and context engineering, geopend op november 17, 2025, https://github.blog/ai-and-ml/github-copilot/how-to-build-reliable-ai-workflows-with-agentic-primitives-and-context-engineering/?utm_source=blog-release-oct-2025&utm_campaign=agentic-copilot-cli-launch-2025
72.	Trace with LangGraph - Docs by LangChain, geopend op november 17, 2025, https://docs.langchain.com/langsmith/trace-with-langgraph
