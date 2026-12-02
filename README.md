# Automotive Embedded Learning App

An advanced, interactive educational platform and simulator suite designed for embedded engineers mastering **C/C++ firmware**, **ARM Cortex-M MCU internals**, **OSEK/Trampoline RTOS**, **AUTOSAR Classic**, and **In-Vehicle Networks (CAN, J1939, ISO-TP, UDS)**.

---

## 🎯 Target Platform & Hardware
- **Target MCU:** STMicroelectronics **STM32F407** (ARM Cortex-M4, Hardware FPU, ARMv7-M architecture).
- **Core Compilation Target:** GNU Arm Embedded Toolchain (`arm-none-eabi-gcc`) with flags:
  ```bash
  -mcpu=cortex-m4 -mthumb -mfpu=fpv4-sp-d16 -mfloat-abi=hard
  ```
- **Delivery Model:** High-density Next.js web application paired with a self-contained portable `.exe` launcher (`automotive-learning-launcher.exe`) that manages sandboxed local toolchains.

---

## 🧭 Project Architecture & Scientific Directory Layout

```text
Learning_C_C++_app/
├── .agents/
│   ├── rules.md                           # Master Project Rulebook & Workflow Guide
│   └── skills/                            # Workspace skill catalog (75 verified skills)
├── content/                               # Decoupled curriculum (Markdown + Frontmatter)
│   ├── schema/                            # JSON validation schemas (lesson & quiz schemas)
│   ├── modules/                           # 8 Core curriculum modules
│   │   ├── 00-program-lifecycle/          # Reset to main, startup, linker, stack, ISRs
│   │   ├── 01-firmware-c-cpp/             # Volatile, registers, bitwise, MISRA C
│   │   ├── 02-mcu-fundamentals/           # Cortex-M NVIC, peripherals, clocks
│   │   ├── 03-rtos-osek-trampoline/       # OSEK tasks, alarms, resources, OIL files
│   │   ├── 04-automotive-networks/        # CAN 2.0B, CAN FD, J1939, LIN, ISO-TP
│   │   ├── 05-diagnostics-uds/            # UDS ISO 14229, DTCs, security access
│   │   ├── 06-autosar-classic/            # BSW layers, RTE contracts, ARXML flow
│   │   └── 07-safety-and-quality/         # ISO 26262, MISRA audits, static analysis
│   └── quizzes/                           # Question bank with explanations & source citations
├── src/                                   # Application Source Code (Next.js 14+ / React 19)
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
│   ├── unit/                              # Vitest state machine tests
│   ├── e2e/                               # Playwright interactive UI lab tests
│   └── golden-vectors/                    # Recorded CAN logs and diagnostic traces
├── skill-matrix-and-architecture-blueprint.md # Master architecture blueprint
├── skills-lock.json                       # Agent skills dependency lockfile
├── state.json                             # Machine-readable session progress state
└── README.md                              # This onboarding guide
```

---

## 🛠️ Multi-Day Phased Roadmap

| Phase | Focus Domain | Status |
| :--- | :--- | :--- |
| **Phase 1** | Environment Bootstrap & Architecture Design (Day 1) | **Completed** |
| **Phase 2** | Curriculum Seeding & Content Schema (Day 2) | **Completed** |
| **Phase 3** | Core Simulation Engines (OSEK, CAN, UDS) (Day 3–4) | **Completed** |
| **Phase 4** | Frontend UI & Interactive Dashboard (Day 5–6) | **Completed** |
| **Phase 5** | STM32F407 Firmware Labs & MISRA Code Review (Day 7–8) | **Completed** |
| **Phase 6** | Verification, Packaging & Delivery (Day 9) | **Completed** |

See [`docs/release-notes.md`](file:///g:/Learning_C_C++_app/docs/release-notes.md) for quick-start commands and [`docs/pre-mortem-evaluation.md`](file:///g:/Learning_C_C++_app/docs/pre-mortem-evaluation.md) for the release readiness audit.

---

## 📖 Key Project Documents
- **Master Rulebook:** [`.agents/rules.md`](file:///g:/Learning_C_C++_app/.agents/rules.md)
- **Master Architecture Blueprint:** [`skill-matrix-and-architecture-blueprint.md`](file:///g:/Learning_C_C++_app/skill-matrix-and-architecture-blueprint.md)
- **Session Restoration Log:** [`docs/memory-log.md`](file:///g:/Learning_C_C++_app/docs/memory-log.md)
- **Session Progress State:** [`state.json`](file:///g:/Learning_C_C++_app/state.json)
