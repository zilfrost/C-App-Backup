# Project Memory Log & Context Restoration Journal

**Project:** Automotive Embedded Learning App  
**Target Hardware:** STM32F407 (ARM Cortex-M4, FPU)  
**Last Updated:** 2026-11-08  
**Current Phase:** Phase 2 (Curriculum Seeding & Content Schema)  

---

## 1. Executive Context & System Architecture
- **Objective:** Build an educational, high-density desktop/web application for practicing/aspiring embedded engineers to learn C/C++, MCU internals (Cortex-M reset-to-main, startup, linker scripts, NVIC, peripherals), OSEK/Trampoline RTOS, AUTOSAR Classic (BSW/RTE), In-Vehicle Networks (CAN 2.0B, CAN FD, J1939, ISO-TP), and UDS Diagnostics (ISO 14229).
- **Core Technology Stack:**
  - **App Shell & UI:** Next.js 14+ / React 19, TypeScript, Tailwind CSS, shadcn/ui.
  - **Simulators:** Pure deterministic state machines in TypeScript / C++ (Wasm) and Python.
  - **Firmware Targets:** Bare-metal STM32F407 (`arm-none-eabi-gcc`) and Trampoline OS (OIL / `goil`).
  - **Distribution:** Self-contained `.exe` launcher that checks and bootstraps required toolchains locally in `.tools/`.

---

## 2. Completed Milestones & Actions Log

### [Day 1 - 2026-11-08] Phase 1: Environment Bootstrap & Architecture Design (COMPLETED)
- **Git Global Configuration:**
  - Configured `user.name` = `zilfrost`
  - Configured `user.email` = `phucnht3108@gmail.com`
  - Renamed default branch to `main`
  - Connected remote origin to `https://github.com/zilfrost/C-App-Backup.git`
- **Agent Skill Ecosystem:**
  - Installed `ui-ux-pro-max-cli` globally and initialized UI/UX Pro Max suite for Antigravity (`.agents/skills/ui-ux-pro-max`, `design-system`, `ui-styling`, `brand`, etc.).
  - Installed 67 engineering skills from `jeffallan/claude-skills` via `npx skills` (`cpp-pro`, `embedded-systems`, `test-master`, `architecture-designer`, etc.).
  - Total verified skills: **75 skills** in `.agents/skills/`.
  - Created and verified [`skills-lock.json`](file:///g:/Learning_C_C++_app/skills-lock.json).
- **Master Strategy & Blueprint:**
  - Generated [`skill-matrix-and-architecture-blueprint.md`](file:///g:/Learning_C_C++_app/skill-matrix-and-architecture-blueprint.md) mapping all 75 skills to project phases and app modules.
  - Formulated [`.agents/rules.md`](file:///g:/Learning_C_C++_app/.agents/rules.md) as the master project rulebook, defining directory structures, multi-day execution plans, and context protocols.
- **Phase 1, Task 1.1:**
  - Created all 35 scientific project directories across `content/`, `src/`, `simulators/`, `firmware/`, `tools/`, `docs/`, `tests/`, and `scripts/`.
  - Placed `.gitkeep` placeholders to track empty directories.
  - Verified 100% of lockfile skills are intact on disk.
- **Phase 1, Task 1.2:**
  - Authored launcher specification [`tools/launcher-spec.md`](file:///g:/Learning_C_C++_app/tools/launcher-spec.md) covering MinGW GCC, Python Embedded, and GNU Arm Toolchain (`arm-none-eabi-gcc`).
  - Built working PowerShell bootstrap script [`tools/bootstrap.ps1`](file:///g:/Learning_C_C++_app/tools/bootstrap.ps1) with preflight checks and environment isolation.
- **Phase 1, Task 1.3:**
  - Created initial state tracking files: [`state.json`](file:///g:/Learning_C_C++_app/state.json) and [`docs/memory-log.md`](file:///g:/Learning_C_C++_app/docs/memory-log.md).
  - Added root project onboarding [`README.md`](file:///g:/Learning_C_C++_app/README.md) and [`.gitignore`](file:///g:/Learning_C_C++_app/.gitignore).

---

## 3. Phase 1 Checklist (Completed)

| Task ID | Description | Primary Skills | Status |
| :--- | :--- | :--- | :--- |
| **Task 1.1** | Initialize folder structure & verify skill integration | `architecture-designer`, `devops-engineer` | **Completed** |
| **Task 1.2** | Design `.exe` Launcher bootstrap architecture | `cli-developer`, `devops-engineer` | **Completed** |
| **Task 1.3** | Create initial state files (`state.json`, `docs/memory-log.md`) | `code-documenter` | **Completed** |

---

## 4. Immediate Next Actions (Phase 2: Curriculum Seeding & Content Schema)
1. **Task 2.1:** Implement content JSON validation schemas (`content/schema/lesson.schema.json` and `content/schema/quiz.schema.json`) using `test-master`.
2. **Task 2.2:** Author Module 00 (Program Lifecycle: Reset to `main`, startup code, linker scripts, stack/heap) and Module 01 (Embedded C/C++ & MISRA) using `automotive-embedded`.
3. **Task 2.3:** Write the content CI validation script (`scripts/validate-content.py`) using `python-pro`.
