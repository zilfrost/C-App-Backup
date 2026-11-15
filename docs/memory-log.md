# Project Memory Log & Context Restoration Journal

**Project:** Automotive Embedded Learning App  
**Target Hardware:** STM32F407 (ARM Cortex-M4, FPU)  
**Last Updated:** 2026-11-15  
**Current Phase:** Phase 3 (Core Simulation Engines) — Phase 2 Completed  

---

## 1. Executive Context & System Architecture
- **Objective:** Build an educational, high-density desktop/web application for practicing/aspiring embedded engineers to learn C/C++, MCU internals (Cortex-M reset-to-main, startup, linker scripts, NVIC, peripherals), OSEK/Trampoline RTOS, AUTOSAR Classic (BSW/RTE), In-Vehicle Networks (CAN 2.0B, CAN FD, J1939, ISO-TP), and UDS Diagnostics (ISO 14229).
- **Core Technology Stack:**
  - **App Shell & UI:** Next.js 14+ / React 19, TypeScript, Tailwind CSS, shadcn/ui.
  - **Simulators:** Pure deterministic state machines in TypeScript / C++ (Wasm) and Python.
  - **Firmware Targets:** Bare-metal STM32F407 (`arm-none-eabi-gcc`) and Trampoline OS (OIL / `goil`).
  - **Distribution:** Self-contained `.exe` launcher bootstrapping toolchains in `.tools/`.

---

## 2. Completed Milestones & Actions Log

### [Day 1 - 2026-11-08] Phase 1: Environment Bootstrap & Architecture Design — COMPLETED
- Git configured: `zilfrost` / `phucnht3108@gmail.com`, remote `https://github.com/zilfrost/C-App-Backup.git`, branch `main`.
- 75 skills installed and verified in `.agents/skills/` (67 from `jeffallan/claude-skills` + 8 from `ui-ux-pro-max` suite).
- Master blueprint [`skill-matrix-and-architecture-blueprint.md`](file:///g:/Learning_C_C++_app/skill-matrix-and-architecture-blueprint.md) generated.
- 35 scientific directories scaffolded with `.gitkeep` placeholders.
- Launcher spec [`tools/launcher-spec.md`](file:///g:/Learning_C_C++_app/tools/launcher-spec.md) and bootstrap script [`tools/bootstrap.ps1`](file:///g:/Learning_C_C++_app/tools/bootstrap.ps1) created.
- Context files [`state.json`](file:///g:/Learning_C_C++_app/state.json), [`docs/memory-log.md`](file:///g:/Learning_C_C++_app/docs/memory-log.md), [`README.md`](file:///g:/Learning_C_C++_app/README.md), and [`.gitignore`](file:///g:/Learning_C_C++_app/.gitignore) created.
- All files committed locally: `3ea903a — feat: complete phase 1 environment bootstrap and architecture design` (663 files, 243,858 insertions).

---

### [Day 2 - 2026-11-09 to 2026-11-15] Phase 2: Curriculum Seeding & Content Schema — COMPLETED

#### Task 2.1: Content Schemas Implemented (Skill: `test-master`)
- [`content/schema/lesson.schema.json`](file:///g:/Learning_C_C++_app/content/schema/lesson.schema.json):
  - JSON Schema (Draft-07) validating frontmatter: `id`, `module`, `title`, `level`, `tags`, `est_minutes`, `sources`, optional `exercise` ladder.
- [`content/schema/quiz.schema.json`](file:///g:/Learning_C_C++_app/content/schema/quiz.schema.json):
  - JSON Schema (Draft-07) validating quiz items: `id`, `lesson_id`, `module`, `type`, `question`, `answer`, `explanation` ($\ge 20$ chars, hex/bit reasons required), `difficulty`, `source`.

#### Task 2.2: Module 00 & Module 01 Curriculum Authored (Skill: `automotive-embedded`)
Authored 7 deep, hardware-level lessons with 21 accompanying quiz items and coding exercises:
- **Module 00: Program Lifecycle (`content/modules/00-program-lifecycle/`):**
  1. [`program-lifecycle-reset-01.md`](file:///g:/Learning_C_C++_app/content/modules/00-program-lifecycle/program-lifecycle-reset-01.md): Reset vector fetch, SP initialization, VTOR relocation, and Thumb bit rules.
     - Quiz: [`program-lifecycle-reset-01.quiz.json`](file:///g:/Learning_C_C++_app/content/quizzes/program-lifecycle-reset-01.quiz.json) (3 items).
  2. [`program-lifecycle-startup-01.md`](file:///g:/Learning_C_C++_app/content/modules/00-program-lifecycle/program-lifecycle-startup-01.md): Startup mechanics: Flash wait states before clock PLL, FPU CPACR full access, `.data` copy loop, `.bss` word zeroing.
     - Quiz: [`program-lifecycle-startup-01.quiz.json`](file:///g:/Learning_C_C++_app/content/quizzes/program-lifecycle-startup-01.quiz.json) (3 items).
  3. [`program-lifecycle-linker-01.md`](file:///g:/Learning_C_C++_app/content/modules/00-program-lifecycle/program-lifecycle-linker-01.md): Linker script anatomy, VMA vs LMA (`AT> FLASH`), `LOADADDR`, symbol reference rules, and stack/heap sizing.
     - Quiz: [`program-lifecycle-linker-01.quiz.json`](file:///g:/Learning_C_C++_app/content/quizzes/program-lifecycle-linker-01.quiz.json) (3 items).

- **Module 01: Firmware C/C++ & MISRA (`content/modules/01-firmware-c-cpp/`):**
  1. [`firmware-volatile-01.md`](file:///g:/Learning_C_C++_app/content/modules/01-firmware-c-cpp/firmware-volatile-01.md): `volatile` semantics, memory-mapped registers, disassembly proof of caching avoidance, and MISRA Directive 4.3.
     - Quiz: [`firmware-volatile-01.quiz.json`](file:///g:/Learning_C_C++_app/content/quizzes/firmware-volatile-01.quiz.json) (3 items).
  2. [`firmware-bit-operations-01.md`](file:///g:/Learning_C_C++_app/content/modules/01-firmware-c-cpp/firmware-bit-operations-01.md): Register bit manipulation, multi-bit field insertion, atomic BSRR single-instruction writes vs non-atomic ODR races.
     - Quiz: [`firmware-bit-operations-01.quiz.json`](file:///g:/Learning_C_C++_app/content/quizzes/firmware-bit-operations-01.quiz.json) (3 items).
  3. [`firmware-fixed-width-types-01.md`](file:///g:/Learning_C_C++_app/content/modules/01-firmware-c-cpp/firmware-fixed-width-types-01.md): `<stdint.h>` types, C integer promotion pitfalls (8-bit to 32-bit signed int), and CAN signal packing (Motorola Big-Endian vs Intel Little-Endian).
     - Quiz: [`firmware-fixed-width-types-01.quiz.json`](file:///g:/Learning_C_C++_app/content/quizzes/firmware-fixed-width-types-01.quiz.json) (3 items).
  4. [`firmware-misra-rules-01.md`](file:///g:/Learning_C_C++_app/content/modules/01-firmware-c-cpp/firmware-misra-rules-01.md): MISRA C:2012 determinism pillars: Rule 21.3 (no malloc/heap), Rule 17.2 (no recursion), Rule 16.4 (switch default), Rule 15.1 (no goto).
     - Quiz: [`firmware-misra-rules-01.quiz.json`](file:///g:/Learning_C_C++_app/content/quizzes/firmware-misra-rules-01.quiz.json) (3 items).

#### Task 2.3: Content CI Validation Automation (Skills: `python-pro`, `test-master`)
- Built [`scripts/validate-content.py`](file:///g:/Learning_C_C++_app/scripts/validate-content.py) (Python standard library) and [`scripts/validate-content.js`](file:///g:/Learning_C_C++_app/scripts/validate-content.js) (Node.js engine).
- Validates frontmatter syntax, field schemas, quiz structure, explanation minimum lengths, and performs 100% cross-reference referential integrity check (no orphaned quiz items, no broken prerequisites, no module mismatches).
- Verification Result: **7 lessons, 21 quiz items — 100% PASS, 0 errors**.

---

## 3. Phase 2 Checklist (Completed)

| Task ID | Description | Primary Skills | Status |
| :--- | :--- | :--- | :--- |
| **Task 2.1** | Implement content JSON validation schemas | `test-master` | **Completed** |
| **Task 2.2** | Author Module 00 & Module 01 lesson content | `automotive-embedded` | **Completed** |
| **Task 2.3** | Write content CI validation script | `python-pro`, `test-master` | **Completed** |

---

## 4. Immediate Next Actions (Phase 3: Core Simulation Engines)
1. **Task 3.1:** Build the OSEK Task Scheduler & Priority Ceiling Protocol pure state machine (`src/core/osek/`) using `automotive-embedded` and `cpp-pro`.
2. **Task 3.2:** Build the CAN 2.0B / CAN FD frame encoder/decoder and J1939 PGN/SPN extraction engine (`src/core/can/` and `src/core/j1939/`) using `automotive-embedded` and `cpp-pro`.
3. **Task 3.3:** Build the ISO-TP multi-frame transport layer and UDS (ISO 14229) diagnostic session virtual ECU (`src/core/isotp/` and `src/core/uds/`) using `automotive-embedded` and `python-pro`.
4. **Task 3.4:** Execute comprehensive unit test suites (`tests/unit/`) for all simulation engines using `test-master`.
