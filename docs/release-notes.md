# Release Notes — v1.0.0

**Project:** Automotive Embedded Learning App  
**Target MCU:** STMicroelectronics STM32F407VG (ARM Cortex-M4F, 168 MHz)  
**Release Date:** 2026-12-02

---

## What's Included in v1.0.0

### 1. Curriculum & Knowledge Base (Phase 2)
- **Module 00 — Program Lifecycle:** Reset sequence, `Reset_Handler` startup code, linker scripts (`.isr_vector`, `.text`, `.data`, `.bss`).
- **Module 01 — Embedded C/C++ & MISRA:** `volatile` correctness, bit manipulation, fixed-width integers, MISRA C:2012 rules.
- **21 Interactive Quiz Items** validated against `content/schema/lesson.schema.json` and `content/schema/quiz.schema.json` via `scripts/validate-content.js`.

### 2. Pure Simulation Engines (Phase 3)
- **OSEK/VDX Scheduler (`src/core/osek/`):** Preemptive & non-preemptive scheduling, Immediate Priority Ceiling Protocol (PCP), LIFO resource checks, Extended Task events.
- **CAN 2.0B / CAN FD & J1939 (`src/core/can/`, `src/core/j1939/`):** Frame encoding, bit stuffing, wired-AND arbitration, PDU1/PDU2 PGN & SPN physical decoding.
- **ISO-TP (`src/core/isotp/`):** Single-Frame, First-Frame, Consecutive-Frame segmentation, Flow Control (`CTS`), and reassembly.
- **UDS ISO 14229 Virtual ECU (`src/core/uds/`):** `0x10` SessionControl, `0x22` ReadDataByIdentifier (`0xF190` VIN), `0x27` SecurityAccess seed/key, `0x2E` WriteDataByIdentifier, `0x3E` TesterPresent.
- **Verification:** `node tests/unit/run-all-tests.ts` — 5 suites, 21/21 unit tests passing.

### 3. Next.js 14 Workbench UI (Phase 4)
- High-density dark `Developer Mono` theme (`IBM Plex Sans` + `JetBrains Mono`).
- Interactive labs at `/simulators/osek`, `/simulators/can`, `/simulators/isotp`, and `/simulators/uds`.
- Curriculum viewer at `/curriculum/[module]` and `/curriculum/[module]/[lesson]`.

### 4. STM32F407 Bare-Metal Firmware Labs & MISRA Audit (Phase 5)
- Linker script (`stm32f407_flash.ld`), startup code (`startup_stm32f407.c`), register-level GPIO & bxCAN drivers.
- Labs: PA5 SysTick LED Blink, CAN Loopback Self-Test, HardFault Diagnosis (`CFSR`/`BFAR`/`MMFAR` `.noinit` ring buffer).
- MISRA C:2012 audit report (`docs/phase5-misra-audit.md`).

### 5. Verification, Launcher & CI Packaging (Phase 6)
- Playwright E2E test suite (`tests/e2e/curriculum.spec.ts`, `tests/e2e/simulators.spec.ts`).
- Standalone launcher sources (`tools/launcher/main.go`, `tools/launcher.py`) and Windows `.exe` builder (`tools/build-launcher.ps1`).
- GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- Pre-mortem evaluation (`docs/pre-mortem-evaluation.md`).

---

## Quick Start

```powershell
# 1. Install Node dependencies
npm.cmd install

# 2. Validate curriculum & run unit tests
node scripts/validate-content.js
node tests/unit/run-all-tests.ts

# 3. Start the learning workbench
npm.cmd run dev

# 4. Run Playwright E2E tests
npm.cmd run test:e2e

# 5. (Optional) Build standalone Windows launcher (requires Go 1.22+ or PyInstaller)
.\tools\build-launcher.ps1
```
