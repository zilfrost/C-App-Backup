# Master Project Rulebook & Workflow Guide: Automotive Embedded Learning App

## 1. Project Vision & Core Architecture
- **Target Microcontroller:** STM32F407 (Cortex-M4, FPU, ARMv7-M architecture).
- **Core Domains:** Program Lifecycle, Embedded C/C++ (MISRA C compliance), OSEK/Trampoline RTOS, AUTOSAR Classic BSW, In-Vehicle Networks (CAN 2.0B, CAN FD, J1939, ISO-TP), and UDS Diagnostics (ISO 14229).
- **Delivery Format:** A self-contained executable (`.exe`) launcher that bootstraps the environment, checks/downloads necessary toolchains (`arm-none-eabi-gcc`, Host GCC/G++, Python), and sets up the clean workspace tree.

---

## 2. Master Skill Mapping & Invocation Rules
You must invoke the appropriate skill based on the exact task being performed:

| Task / Module | Primary Skill | Secondary / Supporting Skill | Purpose & Enforcement |
| :--- | :--- | :--- | :--- |
| **Curriculum Content Authoring** | `automotive-embedded` | `rag-architect`, `prompt-engineer` | Write lessons/quizzes adhering strictly to technical accuracy, exact hex formats, and OSEK/AUTOSAR specifications. |
| **Firmware & Simulator Core Logic** | `cpp-pro` / `python-pro` | `embedded-systems` | Build deterministic pure state machines for OSEK scheduling, CAN/UDS parsers, and STM32F407 register drivers. |
| **Code Quality & MISRA Audit** | `code-reviewer` | `secure-code-guardian` | Review student code or internal C/C++ snippets for MISRA C:2012 rules, type safety, volatile correctness, and zero dynamic allocation. |
| **Debugging & HardFault Analysis** | `debugging-wizard` | `embedded-systems` | Analyze Cortex-M stack frames, CFSR/BFAR registers, and unstacking faults during firmware troubleshooting. |
| **UI/UX & Dashboard Design** | `ui-ux-pro-max` | `ui-styling`, `design-system` | Design high-data-density dark/light interfaces, monospace register hex views, and timing Gantt charts. |
| **Web Client Development** | `nextjs-developer` | `react-expert`, `typescript-pro` | Construct the Next.js interactive dashboard, lesson viewer, and visual simulator components. |
| **Testing & Verification** | `test-master` | `playwright-expert` | Author unit test suites (Vitest/Unity) for engine logic and browser E2E test scripts for interactive UI labs. |
| **System Architecture & Pre-Mortem** | `architecture-designer` | `the-fool` | Draft Architecture Decision Records (ADRs) and perform pre-mortem audits on pedagogical design or system flaws. |
| **Packaging & CI/CD Tooling** | `devops-engineer` | `cli-developer` | Construct Docker containers, validation scripts, and the `.exe` bootstrap packaging pipeline. |

---

## 3. Scientific Project Directory Tree

```text
Learning_C_C++_app/
├── .agents/
│   ├── rules.md                           # This master rulebook
│   └── skills/                            # Workspace skill library link
├── content/                               # Decoupled curriculum (Markdown + Frontmatter)
│   ├── schema/                            # JSON validation schemas for content
│   └── modules/                           # 8 Automotive curriculum modules
├── src/                                   # Application Source Code (Next.js / React)
│   ├── app/                               # App Router pages and simulators
│   ├── components/                        # UI components & automotive widgets
│   └── core/                              # Pure simulator state machines (OSEK, CAN, UDS)
├── simulators/                            # Standalone backend/script simulators
├── firmware/                              # STM32F407 bare-metal and Trampoline OS lab code
│   ├── startup/                           # Reset handler, linker scripts (.ld), vector table
│   ├── drivers/                           # STM32F4xx peripheral drivers (GPIO, CAN, TIM)
│   └── apps/                              # Practical firmware labs and exercises
├── tools/                                 # Launcher & environment bootstrap scripts
├── docs/                                  # Technical documentation & memory logs
│   └── memory-log.md                      # AI context restoration journal
├── tests/                                 # Unit & E2E verification suites
├── state.json                             # Raw machine-readable session progress state
└── README.md                              # Onboarding guide
```

---

## 4. Multi-Day Phased Execution Plan (Checklists)

To prevent token exhaustion and loss of context, execution is broken down into manageable phases spanning multiple days.

### Phase 1: Environment Bootstrap & Architecture Design (Day 1)
- [x] **Task 1.1:** Initialize the workspace folder structure and verify skill integration (`skills-lock.json`). *(Skill: `architecture-designer`, `devops-engineer`)*
- [x] **Task 1.2:** Design the `.exe` Launcher bootstrap architecture (specifying automatic download logic for MinGW GCC, Python Embedded, and Arm GNU Toolchain `arm-none-eabi-gcc`). *(Skill: `cli-developer`, `devops-engineer`)*
- [x] **Task 1.3:** Create initial state files (`state.json` and `docs/memory-log.md`). *(Skill: `code-documenter`)*

### Phase 2: Curriculum Seeding & Content Schema (Day 2)
- [x] **Task 2.1:** Implement content JSON validation schemas (`lesson.schema.json`, `quiz.schema.json`). *(Skill: `test-master`)*
- [x] **Task 2.2:** Author Module 00 (Program Lifecycle) and Module 01 (Embedded C/C++ & MISRA) markdown content. *(Skill: `automotive-embedded`)*
- [x] **Task 2.3:** Write the content CI validation script (`scripts/validate-content.py`). *(Skill: `python-pro`, `test-master`)*

### Phase 3: Core Simulation Engines (Day 3-4)
- [x] **Task 3.1:** Build the OSEK Task Scheduler & Priority Ceiling Protocol pure state machine. *(Skill: `automotive-embedded`, `cpp-pro`)*
- [x] **Task 3.2:** Build the CAN 2.0B / CAN FD frame encoder/decoder and J1939 PGN/SPN extraction engine. *(Skill: `automotive-embedded`, `cpp-pro`)*
- [x] **Task 3.3:** Build the ISO-TP multi-frame transport layer and UDS (ISO 14229) diagnostic session virtual ECU. *(Skill: `automotive-embedded`, `python-pro`)*
- [x] **Task 3.4:** Execute unit test suites for all simulation engines. *(Skill: `test-master`)*

### Phase 4: Frontend UI & Interactive Dashboard (Day 5-6)
- [x] **Task 4.1:** Establish the Tailwind CSS design system with high-data-density dark theme tokens and monospace styling. *(Skill: `ui-ux-pro-max`, `ui-styling`)*
- [x] **Task 4.2:** Build Next.js lesson viewer, interactive Gantt scheduler component, and hex bitfield strip inspector. *(Skill: `nextjs-developer`, `react-expert`)*
- [x] **Task 4.3:** Integrate simulators into interactive client-side lab views. *(Skill: `react-expert`)*

### Phase 5: STM32F407 Firmware Labs & Code Review (Day 7-8)
- [x] **Task 5.1:** Write bare-metal STM32F407 startup code, linker script, and GPIO/CAN driver exercises. *(Skill: `embedded-systems`, `cpp-pro`)* — COMPLETED 2026-11-25
- [x] **Task 5.2:** Apply the `code-reviewer` skill to audit firmware lab code for MISRA C compliance, fixed-width types, and pointer safety. *(Skill: `code-reviewer`)* — COMPLETED 2026-11-25
- [x] **Task 5.3:** Build HardFault analysis and stack overflow detection lab scenarios. *(Skill: `debugging-wizard`)* — COMPLETED 2026-11-25

### Phase 6: Verification, Packaging & Delivery (Day 9)
- [x] **Task 6.1:** Run comprehensive Playwright E2E tests across learner interaction workflows. *(Skill: `playwright-expert`, `test-master`)* — COMPLETED 2026-12-02
- [x] **Task 6.2:** Package the launcher script and application bundle into a standalone `.exe` using PyInstaller / Go wrapper. *(Skill: `devops-engineer`, `cli-developer`)* — COMPLETED 2026-12-02
- [x] **Task 6.3:** Conduct pre-mortem evaluation and finalize release documentation. *(Skill: `the-fool`, `code-documenter`)* — COMPLETED 2026-12-02

---

## 5. Memory Backup & Context Restoration Protocol

To prevent token overflow and ensure continuity across days:
1. **Update After Every Task (Mandatory):** After completing any individual task (e.g. Task 2.1, Task 3.2), the AI **must immediately** update both `docs/memory-log.md` and `state.json` before moving on. No task is considered complete until the memory is written. This applies automatically — the user should never need to ask.
2. **Update After Every Phase (Mandatory):** At the conclusion of a full phase, perform a comprehensive memory update summarizing all completed tasks, artifacts created, decisions made, and the next phase's immediate actions.
3. **End-of-Session Command:** At the conclusion of any active working day, prompt the AI: *"Summarize today's progress, unresolved issues, and next tasks, and update `docs/memory-log.md` and `state.json`."*
4. **Start-of-Session Restoration:** At the beginning of a new session, the AI reads `docs/memory-log.md` and `state.json` first to restore 100% of working context without rescanning previous chat history.

---

## 6. Self-Contained `.exe` Launcher & Toolchain Bootstrap Architecture

The final distribution tool is a single executable (`automotive-learning-launcher.exe`) operating as follows:
1. **Workspace Initialization:** When launched in any target folder, it creates the scientific directory tree (`content/`, `src/`, `simulators/`, `firmware/`, `tools/`).
2. **Toolchain Health Check:**
   - Checks host system for `gcc`/`g++` (MinGW-w64). If missing or outdated, downloads and extracts a portable build into `.tools/mingw/`.
   - Checks for Python runtime. If missing, downloads a lightweight embedded Python distribution into `.tools/python/`.
   - Downloads the **GNU Arm Embedded Toolchain (`arm-none-eabi-gcc`)** into `.tools/arm-toolchain/` specifically configured for STM32F407 compilation (`-mcpu=cortex-m4 -mthumb -mfpu=fpv4-sp-d16 -mfloat-abi=hard`).
3. **Environment Isolation:** Automatically configures local environment variables (`PATH`) pointing strictly to `.tools/` bins for the workspace session, preventing pollution of the host machine while guaranteeing a fully working compilation environment anywhere.