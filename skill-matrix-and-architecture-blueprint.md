# Skill Matrix and Architecture Blueprint: Automotive Embedded Learning App

**Document Version:** 1.0.0  
**Status:** Approved Master Architecture Blueprint  
**Target System:** Automotive Embedded Learning Application (C/C++, MCU, OSEK/Trampoline OS, AUTOSAR Classic, CAN/J1939/UDS)  
**Workspace:** `g:\Learning_C_C++_app`

---

## 1. Executive Summary

This blueprint establishes the master development strategy and capability matrix for the **Automotive Embedded Learning Application**. The workspace hosts an ecosystem of **75 active skills** in `.agents/skills/` spanning low-level automotive and embedded firmware, systems programming, backend architectures, UI/UX design intelligence, full-stack frameworks, quality assurance, and DevOps automation.

### Core Strategic Focus
The objective of the application is to provide practicing and aspiring embedded engineers with a rigorous, high-fidelity platform to learn, simulate, and master:
1. **The Program Lifecycle & Bare-Metal MCU:** Reset vector to `main()`, startup code, linker scripts, stack/heap boundaries, NVIC exceptions, Cortex-M register bitfields, and cache/DMA coherence.
2. **Safety-Oriented Embedded C/C++:** MISRA C:2012/2023 compliance, fixed-width types, zero-dynamic-allocation runtime paradigms, and ISO 26262 safety considerations.
3. **RTOS & OSEK/Trampoline OS:** Statically configured OSEK/VDX and AUTOSAR OS, OIL generation (`goil`), alarms, resources, priority ceiling protocol, events, and ISR1/ISR2.
4. **In-Vehicle Networking & Diagnostics:** CAN 2.0B / CAN FD frame mechanics, arbitration races, J1939 29-bit PGN/SPN decoding, ISO-TP (ISO 15765-2) multi-frame transport, and UDS (ISO 14229) client-server diagnostic sessions with NRCs.
5. **AUTOSAR Classic Platform Architecture:** Layered BSW architecture, Virtual Functional Bus (VFB), RTE contracts, and communication/diagnostic stacks.

By combining specialized domain skills (`automotive-embedded`, `embedded-systems`, `cpp-pro`) with visual and interaction intelligence (`ui-ux-pro-max`, `ui-styling`, `design-system`) and robust verification suites (`test-master`, `playwright-expert`, `secure-code-guardian`), this blueprint aligns every skill to its optimal role across the project lifecycle.

---

## 2. Master Skill Matrix Table

The table below catalogs all workspace skills, organized by functional domain, outlining their core capabilities and exact mapping to the Automotive Embedded Learning App modules.

| Skill Name | Core Domain | Key Capabilities | Target Project Module |
| :--- | :--- | :--- | :--- |
| **`automotive-embedded`** | Low-Level & Embedded Domain | OSEK/Trampoline OS, OIL syntax, AUTOSAR Classic (BSW/RTE), CAN/CAN-FD, J1939, ISO-TP, UDS (ISO 14229), Cortex-M reset sequence, MISRA, ISO 26262 | **Core Domain Engine & Curriculum Source of Truth** |
| **`embedded-systems`** | Low-Level & Embedded Domain | Bare-metal firmware, STM32/Cortex-M peripherals (NVIC, Timers, DMA, CAN), FreeRTOS vs OSEK comparisons, register masks | **Hardware Simulator & Peripheral Labs** |
| **`cpp-pro`** | Systems & Firmware Logic | Modern C++20/C++23, zero-cost abstractions, static memory constraints, fixed-width types, SIMD, CMake toolchains | **C++ Firmware Sandbox & High-Performance Simulator Core** |
| **`rust-engineer`** | Systems & Firmware Logic | Memory safety without GC, type-level state machines, embedded HAL, zero-cost abstractions | **Next-Gen Embedded Exploration & Safe Parser Engines** |
| **`python-pro`** | Backend & Scripting Logic | Type-annotated Python 3.11+, async event loops, pytest test harnesses, trace log parsers | **Curriculum Validation Scripts & Headless Python Simulators** |
| **`fastapi-expert`** | Backend API Architecture | Async ASGI REST & WebSocket endpoints, Pydantic V2 data validation, OpenAPI specs, JWT authentication | **Application Backend API & Simulation Streaming Service** |
| **`websocket-engineer`** | Real-Time Communications | Bidirectional streaming, room management, low-latency binary/JSON bus telemetry broadcasting | **Real-Time CAN Bus & Scheduler Visualizer WebSockets** |
| **`api-designer`** | Architecture & Contracts | REST/WebSocket schema contracts, OpenAPI 3.1 specs, standard error formats, versioning rules | **API Contract Design & Simulator Interface Specifications** |
| **`ui-ux-pro-max`** | Frontend & UI/UX Intelligence | 50+ UI styles, 192 product palettes, technical data density, monospace formatting, chart & timing diagram guidelines | **Master UI/UX Design System & Interactive Visuals** |
| **`ui-styling`** | Frontend & Component Design | Tailwind CSS utility styling, shadcn/ui (Radix UI) component library, dark/light theme tokens, accessible UI controls | **Frontend Component Library & Layout Primitives** |
| **`design-system`** | Frontend & Component Design | 3-layer token architecture (primitive → semantic → component), typography scales, visual consistency rules | **Design Token Specifications & Theme Definitions** |
| **`nextjs-developer`** | Frontend Web Architecture | Next.js 14+ App Router, Server Components (RSC), Server Actions, responsive streaming SSR | **Master Web Application Frontend** |
| **`react-expert`** | Frontend Web Architecture | React 18/19 functional components, custom simulation state hooks, interactive canvas/SVG visualizers | **Interactive Dashboard Widgets & Simulator Controls** |
| **`flutter-expert`** | Cross-Platform Client | Flutter 3+ Dart, Riverpod state management, GoRouter, cross-platform mobile/desktop delivery | **Mobile & Desktop Offline Client (Alternative/Companion)** |
| **`vue-expert` / `vue-expert-js`** | Frontend Web Architecture | Vue 3 Composition API, Pinia store management, Vite bundling | **Alternative Lightweight Dashboard Target** |
| **`angular-architect`** | Frontend Enterprise | Angular 17+ standalone components, NgRx reactive state management | **Enterprise Training Portal Evaluation** |
| **`slides`** | Instructional Content | Strategic HTML presentation slides with Chart.js, visual storytelling, technical diagrams | **Interactive Lesson Walkthroughs & Lecture Slides** |
| **`brand`** | Design & Identity | Visual identity, typography consistency, color palette enforcement, brand guidelines | **App Branding & Visual Identity System** |
| **`banner-design` / `design`** | Creative Assets | SVG diagrams, icons, social previews, course banner illustrations, UI mockups | **Curriculum Badges, Module Banners & System Icons** |
| **`test-master`** | Quality Assurance & Testing | Multi-tier test strategies, unit/integration/E2E test plans, coverage analysis, edge-case test vectors | **Simulator Test Harness & Verification Suite** |
| **`playwright-expert`** | Quality Assurance & Testing | Automated browser testing, Page Object Model, interactive simulator UI verification, visual regressions | **Frontend E2E Testing & User Workflow Verification** |
| **`debugging-wizard`** | Diagnostic & Root-Cause | Hypothesis-driven root-cause analysis, stack trace inspection, deterministic bug isolation | **Diagnostic Debugger for Simulator Faults & User Labs** |
| **`code-reviewer`** | Code Quality & Review | Static code analysis, naming conventions, MISRA compliance checking, architectural smells | **Automated Code Review Engine for Learner Exercises** |
| **`secure-code-guardian`** | Application Security | OWASP Top 10 mitigation, auth token handling, input sanitization, safe sandbox execution | **API Security & In-Browser Code Runner Protection** |
| **`security-reviewer`** | Application Security | Vulnerability assessment, dependency scanning, cryptographic validation | **Application Security Audits & Deployment Review** |
| **`the-fool`** | Architecture & Pre-Mortem | Structured critical reasoning, devil's advocate, assumptions audit, pre-mortem failure mode analysis | **Pedagogical Integrity Audits & Architecture Pre-Mortems** |
| **`chaos-engineer`** | Resilience & Reliability | Failure injection, fault trees, timeout and dropped frame simulation | **CAN Bus Error Frame & Bus-Off Simulation Engine** |
| **`architecture-designer`** | System Architecture | High-level system design, Architecture Decision Records (ADRs), component boundaries | **App High-Level Architecture & Technical ADRs** |
| **`microservices-architect`** | System Architecture | Bounded context isolation, service boundaries, event-driven decoupling | **Multi-ECU Simulation Distributed Topology** |
| **`database-optimizer` / `postgres-pro`** | Data & Storage | PostgreSQL indexing, execution plan analysis, relational schemas for progress and telemetry | **Learner Progress, Quiz Analytics & Trace Repository** |
| **`sql-pro`** | Data & Storage | Complex queries, analytics, spaced repetition scheduling queries | **Learner Retention Database & Leaderboard Queries** |
| **`pandas-pro`** | Data Analytics & Logging | Vectorized trace analysis, ASC/BLF/CSV CAN log processing, performance metric aggregation | **Telemetry Parser & CAN Log Ingestion Engine** |
| **`rag-architect`** | AI & Knowledge Retrieval | Semantic chunking, vector embeddings, hybrid search for AUTOSAR/ISO/MISRA standards | **Automotive AI Tutor & Standards Knowledge Assistant** |
| **`prompt-engineer`** | AI & Instruction Tuning | Chain-of-thought prompt schemas, structured JSON extraction, rubric grading for student answers | **AI Quiz Evaluator & Interactive Tutor Prompts** |
| **`fine-tuning-expert`** | AI Models | Domain adaptation, LoRA/QLoRA datasets for automotive embedded standards | **Custom Automotive Embedded Domain LLM Assistant** |
| **`devops-engineer`** | Infrastructure & CI/CD | Docker multi-stage containers, GitHub Actions CI/CD, Kubernetes manifests, automated testing pipelines | **Containerization, Toolchain CI/CD & Deployments** |
| **`kubernetes-specialist`** | Cloud Infrastructure | Container orchestration, autoscaling simulator pods, resource isolation | **Cloud-Hosted Multi-User Simulation Cluster** |
| **`monitoring-expert` / `sre-engineer`** | Observability & Reliability | Prometheus metrics, Grafana dashboards, application telemetry, latency tracking | **Simulator Performance Monitoring & Health Metrics** |
| **`cli-developer`** | Developer Tooling & CLI | Command-line interfaces, terminal argument parsing, interactive progress bars | **Offline Student CLI Tool (`auto-embed-cli`)** |
| **`mcp-developer`** | Tool Integration | Model Context Protocol servers connecting AI agents to simulators and hardware probes | **AI-to-Simulator MCP Bridge** |
| **`code-documenter`** | Documentation | OpenAPI docs, TypeDoc/JSDoc, curriculum markdown maintenance, learner documentation | **API Documentation & Student Learning Manuals** |
| **`feature-forge`** | Requirements Engineering | EARS-format requirements, PRDs, user stories, acceptance criteria matrices | **Feature Specifications & Module Roadmaps** |
| **`spec-miner`** | Reverse Engineering | Extracting state machines and specifications from legacy C codebases and header files | **AUTOSAR BSW & Trampoline Source Code Parser** |
| **`atlassian-mcp`** | Project Management | Jira sprint planning, issue tracking, Confluence documentation synchronization | **Project Issue Tracking & Milestone Management** |

*(Note: Other specialized web/language skills present in `.agents/skills`—such as `django-expert`, `spring-boot-engineer`, `dotnet-core-expert`, `laravel-specialist`, `rails-expert`, `swift-expert`, `react-native-expert`, `salesforce-developer`, `shopify-expert`, `wordpress-pro`—remain available in the workspace inventory as reference implementations or alternative target stacks).*

---

## 3. Skill Invocation Workflow

To maintain clean separation of concerns and high technical rigor, the agent team should invoke skills sequentially according to the four project phases:

```mermaid
flowchart TD
    subgraph Phase1["Phase 1: Curriculum & Requirements"]
        A1["feature-forge<br/>(EARS Specs & PRD)"] --> A2["automotive-embedded<br/>(Technical Accuracy & Content)"]
        A2 --> A3["rag-architect / prompt-engineer<br/>(Lesson Schema & AI Tutor)"]
    end

    subgraph Phase2["Phase 2: Core Simulators & Engine"]
        B1["architecture-designer<br/>(ADR & Component Interfaces)"] --> B2["automotive-embedded + cpp-pro<br/>(OSEK, CAN, UDS Pure Engines)"]
        B2 --> B3["python-pro + websocket-engineer<br/>(Simulator Runner & Live Streaming)"]
        B3 --> B4["chaos-engineer<br/>(Bus Errors & Inversion Injections)"]
    end

    subgraph Phase3["Phase 3: Frontend & Interaction Design"]
        C1["ui-ux-pro-max + brand<br/>(Design System, Palette, Monospace)"] --> C2["ui-styling + design-system<br/>(Tailwind Tokens & shadcn/ui)"]
        C2 --> C3["nextjs-developer + react-expert<br/>(Dashboards, Gantt, Bitfield Editors)"]
    end

    subgraph Phase4["Phase 4: Verification, Security & CI/CD"]
        D1["test-master<br/>(Unit & Golden Vector Tests)"] --> D2["playwright-expert<br/>(E2E Interactive Lab Tests)"]
        D2 --> D3["secure-code-guardian + code-reviewer<br/>(MISRA Checks & Sandbox Security)"]
        D3 --> D4["devops-engineer<br/>(Docker & CI/CD Content Validator)"]
        D4 --> D5["the-fool<br/>(Pre-Mortem & Assumption Audit)"]
    end

    Phase1 --> Phase2
    Phase2 --> Phase3
    Phase3 --> Phase4
```

### Detailed Execution Guidelines by Phase

#### Phase 1: Curriculum & Content Engineering
1. **Requirements & Scope:** Invoke `feature-forge` to define user stories and acceptance criteria for lessons, interactive exercises, and quizzes.
2. **Domain Content Authoring:** Invoke `automotive-embedded` to author lessons and quizzes adhering to `references/learning-app-design.md`:
   - Keep lessons strictly as data (Markdown with YAML frontmatter).
   - Structure: Concept model $\rightarrow$ Concrete bytes/OIL snippet $\rightarrow$ Pitfalls $\rightarrow$ Coding exercise $\rightarrow$ Quizzes.
   - Enforce exact hex representations (IDs, SIDs, NRCs, PGNs, masks) and standard AUTOSAR/OSEK terminology.
3. **AI Knowledge Assistance:** Invoke `rag-architect` and `prompt-engineer` to build the retrieval index over AUTOSAR specifications and format the prompt rubrics for the student AI tutor.

#### Phase 2: Simulators & Logic Construction
1. **System Modeling:** Invoke `architecture-designer` to write Architecture Decision Records (ADRs) establishing deterministic simulator interfaces (pure state machines with decoupled rendering).
2. **Deterministic Simulator Engines:**
   - **OSEK Scheduler Visualizer:** Invoke `automotive-embedded` and `cpp-pro` (or TypeScript) to build the task state machine (SUSPENDED, READY, RUNNING, WAITING), priority ceiling protocol, and event handling.
   - **CAN / CAN-FD & J1939 Engine:** Implement frame arbitration, bit stuffing, 11-bit vs 29-bit ID masks, PGN/SPN extraction, and DLC byte mapping.
   - **UDS / ISO-TP Server Playground:** Implement ISO 15765-2 multi-frame segmentation (Single Frame, First Frame, Consecutive Frame, Flow Control) and ISO 14229 diagnostic services (`$10`, `$22`, `$27`, `$2E`, `$31`, `$34-$36`) with strict negative response codes (NRCs `$12`, `$13`, `$22`, `$31`, `$35`, `$78`).
3. **Real-Time Data Streaming:** Invoke `websocket-engineer` to transmit simulated bus packets and scheduler tick events to the client interface.
4. **Resilience & Fault Testing:** Invoke `chaos-engineer` to inject bus-off states, acknowledge errors, out-of-order consecutive frames, and priority inversions.

#### Phase 3: Frontend & Learner Experience
1. **Visual Direction:** Invoke `ui-ux-pro-max` and `design-system` to establish a technical, high-information-density UI:
   - Primary dark theme with high-contrast accessibility (`#0B0F17` background, vibrant accent tokens for task states and frame fields).
   - Monospace typography for register addresses, hex dumps, and OIL code.
   - Reusable visual components: Gantt timelines, register bitfield bit-strips, and CAN arbitration race ladders.
2. **UI Implementation:** Invoke `ui-styling`, `nextjs-developer`, and `react-expert` to construct the dashboard, lesson viewer, quiz engine with instant hex explanations, and interactive simulator panels.

#### Phase 4: Quality, Verification & Delivery
1. **Test Verification:** Invoke `test-master` to write unit test vectors verifying every simulator output against the worked examples in `automotive-embedded/references/`.
2. **Browser E2E Testing:** Invoke `playwright-expert` to automate end-to-end user journeys: starting a lesson, building a CAN frame, running a UDS security seed/key flow, and answering spaced-repetition quizzes.
3. **Safety & Security Audits:** Invoke `code-reviewer` to audit code for MISRA compliance, and `secure-code-guardian` to sanitize user-submitted inputs and isolate in-browser code evaluation.
4. **DevOps & Content CI:** Invoke `devops-engineer` to build Docker containers and write a GitHub Actions workflow that automatically validates all lesson markdown frontmatter schemas and broken prerequisite links.
5. **Critical Review:** Invoke `the-fool` to run a pre-mortem analysis on educational engagement, simulator accuracy, and performance bottlenecks before release.

---

## 4. App Architecture & Integration Blueprint

### Recommended Technical Stack
Based on the audited skills and project requirements, the recommended technology stack provides a seamless, developer-friendly, and high-performance foundation:

- **Frontend & App Shell:** Next.js 14+ (App Router) + React 19 + TypeScript (`nextjs-developer`, `typescript-pro`)
- **Styling & Design System:** Tailwind CSS + shadcn/ui + Radix UI Primitives (`ui-styling`, `ui-ux-pro-max`, `design-system`)
- **Simulator Runtime:** TypeScript / WebAssembly (C++ compiled via Emscripten) for instant client-side execution without server roundtrips (`cpp-pro`, `embedded-systems`)
- **Backend & Telemetry (Optional for Multi-User/Cloud):** FastAPI (Python 3.11) + WebSockets (`fastapi-expert`, `python-pro`, `websocket-engineer`)
- **Persistence & Progress Storage:** Local-First SQLite via IndexedDB / WebAssembly (Wasm-SQLite) with optional PostgreSQL sync (`sql-pro`, `postgres-pro`)
- **Testing & Verification:** Vitest (Unit/Logic) + Playwright (E2E UI Labs) (`test-master`, `playwright-expert`)
- **Packaging & Delivery:** Docker multi-stage builds + GitHub Actions CI (`devops-engineer`)

---

### Master Workspace Directory Structure

```text
Learning_C_C++_app/
├── .agents/                                # Agent skills and customization root
│   └── skills/
│       ├── automotive-embedded/            # Domain truth & reference documentation
│       ├── ui-ux-pro-max/                  # Design intelligence database & styling guidelines
│       ├── cpp-pro/                        # C++20 systems programming expertise
│       ├── test-master/                    # Testing architectures and test suites
│       └── ...                             # Full catalog of 75 specialized skills
│
├── content/                                # Decoupled curriculum content (Data files)
│   ├── schema/                             # JSON Schemas for content validation
│   │   ├── lesson.schema.json
│   │   └── quiz.schema.json
│   ├── modules/                            # 8 Core Automotive Curriculum Modules
│   │   ├── 00-program-lifecycle/           # Reset to main, startup, linker, stack, ISRs
│   │   ├── 01-firmware-c-cpp/              # Volatile, bit operations, registers, MISRA
│   │   ├── 02-mcu-fundamentals/            # Cortex-M NVIC, peripherals, clock trees
│   │   ├── 03-rtos-osek-trampoline/        # OSEK tasks, alarms, resources, OIL files
│   │   ├── 04-automotive-networks/         # CAN 2.0B, CAN FD, J1939, LIN, ISO-TP
│   │   ├── 05-diagnostics-uds/             # UDS ISO 14229, DTCs, security access, flashing
│   │   ├── 06-autosar-classic/             # BSW layers, RTE contracts, ARXML flow
│   │   └── 07-safety-and-quality/          # ISO 26262, MISRA audits, static analysis
│   └── quizzes/                            # Question bank tagged with explanations & sources
│
├── src/                                    # Application Source Code
│   ├── app/                                # Next.js App Router (Pages & Layouts)
│   │   ├── (dashboard)/                    # Learner dashboard, progress overview, review queue
│   │   ├── curriculum/[module]/[lesson]/   # Lesson viewer with split simulator view
│   │   ├── simulators/                     # Dedicated standalone sandbox tools
│   │   │   ├── osek-scheduler/             # OSEK Gantt chart & priority ceiling lab
│   │   │   ├── can-frame-builder/          # CAN/CAN FD builder & arbitration race
│   │   │   ├── j1939-decoder/              # 29-bit PGN/SPN log inspector
│   │   │   ├── uds-playground/             # Virtual ECU diagnostic session client
│   │   │   └── cortex-m-register/          # Bitfield & register mask explorer
│   │   └── api/                            # Route handlers (telemetry, trace upload)
│   │
│   ├── components/                         # UI Components (shadcn/ui + domain widgets)
│   │   ├── ui/                             # Buttons, Dialogs, Cards, Badges, Tabs
│   │   ├── domain/                         # Automotive Embedded domain components
│   │   │   ├── HexViewer.tsx               # Formatted hex view with bit inspect
│   │   │   ├── BitfieldStrip.tsx           # Interactive 8/16/32-bit register strip
│   │   │   ├── GanttScheduler.tsx          # Real-time OSEK task timeline
│   │   │   ├── CanFrameCard.tsx            # Color-coded CAN ID/DLC/Payload breakdown
│   │   │   ├── UdsResponseBadge.tsx        # Positive/Negative response indicator
│   │   │   └── OilCodeEditor.tsx           # Syntax-highlighted OIL configuration editor
│   │   └── layout/                         # Navigation bar, sidebar, breadcrumbs
│   │
│   ├── core/                               # Core Domain & Pure Simulator State Machines
│   │   ├── osek/                           # OSEK task scheduler & resource allocator
│   │   ├── can/                            # CAN arbitration, bit stuffing, framing
│   │   ├── j1939/                          # PGN calculator & SPN decoder database
│   │   ├── isotp/                          # ISO 15765-2 multi-frame state machine
│   │   ├── uds/                            # ISO 14229 server state machine & NRC logic
│   │   └── retention/                      # SuperMemo SM-2 spaced repetition scheduler
│   │
│   ├── lib/                                # Utilities, DB client, content loader
│   │   ├── content-loader.ts               # Reads markdown + validates YAML frontmatter
│   │   ├── db.ts                           # SQLite / IndexedDB progress repository
│   │   └── utils.ts                        # Hex formatting and bitwise helpers
│   │
│   └── styles/                             # Design tokens, typography, Tailwind styles
│       ├── globals.css
│       └── tokens.css                      # Semantic tokens for states & protocols
│
├── scripts/                                # Maintenance & Tooling Scripts
│   ├── validate-content.py                 # Content CI: verifies frontmatter, links, quizzes
│   └── generate-search-index.py            # Builds fast client-side search index
│
├── tests/                                  # Comprehensive Test Suites
│   ├── unit/                               # Pure engine unit tests (Vitest)
│   │   ├── osek-scheduler.test.ts          # Validates priority ceiling against OSEK spec
│   │   ├── can-arbitration.test.ts         # Validates 11-bit vs 29-bit race outcomes
│   │   ├── isotp-segmentation.test.ts      # Multi-frame FC/CF timeout & flow control tests
│   │   └── uds-services.test.ts            # Validates positive/negative response codes
│   ├── e2e/                                # End-to-end browser tests (Playwright)
│   │   ├── lesson-flow.spec.ts
│   │   └── simulators.spec.ts
│   └── golden-vectors/                     # Recorded CAN logs & diagnostic traces
│
├── Dockerfile                              # Multi-stage production container
├── package.json                            # Node.js dependencies and build scripts
├── tsconfig.json                           # TypeScript strict mode configuration
└── README.md                               # Project onboarding and developer guide
```

---

### Core Interactive Simulator Specifications

#### 1. OSEK Scheduler & Priority Ceiling Visualizer
- **Skill Alignment:** `automotive-embedded`, `cpp-pro`, `react-expert`.
- **Inputs:** Set of tasks defined by priority, activation frequency/period, execution time, and shared resources (`RESOURCE` with `RESOURCEPROPERTY = STANDARD`).
- **Engine Logic:** Non-preemptive vs full-preemptive scheduling with Immediate Priority Ceiling Protocol (PCP). When a task gets a resource, its dynamic priority immediately rises to the ceiling of the resource, preventing unbounded priority inversion and deadlocks.
- **Visual Display:** Interactive SVG Gantt chart showing state transitions (Running: Blue, Ready: Amber, Waiting: Purple, Blocked: Red), ceiling boost indicators, and timeline ticks. Includes a toggle to disable PCP to visually demonstrate priority inversion.

#### 2. CAN / CAN-FD Frame Builder & Arbitration Race
- **Skill Alignment:** `automotive-embedded`, `embedded-systems`, `ui-styling`.
- **Inputs:** Standard (11-bit) or Extended (29-bit) ID, RTR/RRS bit, IDE bit, FDF bit, BRS bit, DLC (0-8 for CAN, up to 64 for CAN FD), and Hex Data payload.
- **Engine Logic:** Real-time bit-stuffing calculator (stuff bit inserted after 5 consecutive identical bits), CRC-15/CRC-17 calculation, and synchronous multi-node arbitration ladder (dominant `0` wins over recessive `1`).
- **Visual Display:** Interactive bit-strip color-coding each frame segment (SOF, Arbitration, Control, Data, CRC, ACK, EOF), with an arbitration simulation showing two nodes transmitting simultaneously until one detects a mismatch on its transmit pin and backs off.

#### 3. ISO-TP & UDS (ISO 14229) Diagnostic Playground
- **Skill Alignment:** `automotive-embedded`, `python-pro`, `fastapi-expert`.
- **Inputs:** Diagnostic request builder (Session control `$10`, TesterPresent `$3E`, ReadDataByIdentifier `$22`, SecurityAccess `$27`, WriteDataByIdentifier `$2E`).
- **Engine Logic:** 
  - ISO-TP transport layer handling Single Frames (payload $\le$ 7 bytes) and multi-frame segmentation (First Frame $\rightarrow$ Flow Control `ContinueToSend` with `BlockSize` and `STmin` $\rightarrow$ Consecutive Frames).
  - Virtual ECU state machine handling session states (Default, Extended, Programming), security lock levels (Locked, Seed Sent, Unlocked), and response timing parameters ($P_2$, $P_2^*$, $S_3$).
  - Correct NRC generation: NRC `$78` (RequestCorrectlyReceived-ResponsePending), NRC `$22` (ConditionsNotCorrect), NRC `$31` (RequestOutOfRange), NRC `$35` (InvalidKey).
- **Visual Display:** Live protocol analyzer trace view (timestamp, channel, direction, ID, raw bytes, decoded interpretation) paired with an active ECU status card displaying current session, security state, and active timers.

---

## 5. Next Steps & Implementation Milestones

To implement this architecture effectively, the development should follow the phased milestones outlined in `references/learning-app-design.md`:

1. **Milestone 1: Scaffold Workspace & Content Schema**
   - Initialize the Next.js / TypeScript application repository with Tailwind CSS and shadcn/ui.
   - Set up the `content/` directory with `lesson.schema.json` and `quiz.schema.json`.
   - Write the Python schema validation script (`scripts/validate-content.py`).
2. **Milestone 2: Seed Content & Lesson/Quiz Viewer**
   - Author the first two anchor lessons from `references/program-lifecycle.md` and `references/can-j1939-uds.md`.
   - Implement the lesson markdown parser, interactive syntax highlighter, and quiz card component with immediate feedback.
   - Configure local progress tracking via LocalStorage / SQLite.
3. **Milestone 3: Build the CAN & J1939 Decoders**
   - Implement pure deterministic TypeScript functions for CAN frame decomposition and J1939 29-bit PGN/SPN parsing.
   - Build the interactive `HexViewer` and `BitfieldStrip` components.
4. **Milestone 4: Implement OSEK Scheduler Visualizer**
   - Implement the OSEK priority ceiling state machine and OIL parser subset.
   - Render the interactive SVG Gantt chart with task preemption and ceiling boost animations.
5. **Milestone 5: Build UDS & ISO-TP Playground**
   - Build the virtual ECU state machine and multi-frame transport coordinator.
   - Create the diagnostic request builder and trace log view.
6. **Milestone 6: Verification & Test Automation**
   - Write Vitest unit test suites for all simulator engines using golden vectors.
   - Configure Playwright E2E test runs to verify interactive learner flows.
