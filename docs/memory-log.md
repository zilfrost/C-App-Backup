# Project Memory Log & Context Restoration Journal

**Project:** Automotive Embedded Learning App  
**Target Hardware:** STM32F407 (ARM Cortex-M4, FPU)  
**Last Updated:** 2026-11-25  
**Current Phase:** Phase 5 (STM32F407 Firmware Labs & Code Review) — Phase 4 Completed  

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

### [Day 3-4 - 2026-11-15] Phase 3: Core Simulation Engines — COMPLETED

#### Task 3.1: OSEK/VDX 2.2.3 Scheduler & PCP Engine (Skills: `automotive-embedded`, `cpp-pro`)
- [`src/core/osek/types.ts`](file:///g:/Learning_C_C++_app/src/core/osek/types.ts): Defined task structures, states (`SUSPENDED`, `READY`, `RUNNING`, `WAITING`), activation limits, resource ceiling definitions, and event masks.
- [`src/core/osek/scheduler.ts`](file:///g:/Learning_C_C++_app/src/core/osek/scheduler.ts):
  - Pure deterministic state machine supporting standard OSEK OS conformance classes (BCC1, BCC2, ECC1, ECC2).
  - API: `activateTask()`, `terminateTask()`, `chainTask()`, `schedule()`, `getResource()`, `releaseResource()`, `waitEvent()`, `setEvent()`, `clearEvent()`, `stepTick()`.
  - Immediate Priority Ceiling Protocol (PCP) prevents unbounded priority inversion and deadlocks; enforces strict LIFO resource release order (`E_OS_RESOURCE`).
- [`simulators/osek/osek_sim.py`](file:///g:/Learning_C_C++_app/simulators/osek/osek_sim.py): Standalone CLI simulator demonstrating preemption and PCP inversion prevention.

#### Task 3.2: CAN 2.0B / CAN FD & J1939 Engine (Skills: `automotive-embedded`, `cpp-pro`)
- [`src/core/can/types.ts`](file:///g:/Learning_C_C++_app/src/core/can/types.ts): CAN 2.0B (11-bit standard, 29-bit extended) and CAN FD structures.
- [`src/core/can/frame.ts`](file:///g:/Learning_C_C++_app/src/core/can/frame.ts):
  - DLC to payload mapping (DLC 0..15 -> 0..64 bytes).
  - Bit-stuffing algorithm (5 consecutive identical bits -> inject inverse bit).
  - CRC-15 generator polynomial (`0x4599`).
- [`src/core/can/arbitration.ts`](file:///g:/Learning_C_C++_app/src/core/can/arbitration.ts):
  - Synchronous multi-node bus arbitration (dominant 0 overrules recessive 1).
  - Standard frame RTR/IDE tie-breaking vs Extended frame SRR/IDE bit rules.
- [`src/core/j1939/j1939.ts`](file:///g:/Learning_C_C++_app/src/core/j1939/j1939.ts):
  - 29-bit CAN ID decomposition: Priority (3 bits), Extended Data Page (1 bit), Data Page (1 bit), PDU Format ($PF$, 8 bits), PDU Specific ($PS$, 8 bits), Source Address ($SA$, 8 bits).
  - PDU1 ($PF < 240$, peer-to-peer, $PS = DA$, $PGN = (DP \ll 16) \mid (PF \ll 8)$) vs PDU2 ($PF \ge 240$, broadcast, $PS = GE$, $PGN = (DP \ll 16) \mid (PF \ll 8) \mid PS$).
  - SPN database and physical value decoding (Engine Speed SPN 190, Wheel Speed SPN 84, Coolant Temp SPN 110, Fuel Rate SPN 183).

#### Task 3.3: ISO-TP (ISO 15765-2) & UDS Virtual ECU (Skills: `automotive-embedded`, `python-pro`)
- [`src/core/isotp/isotp.ts`](file:///g:/Learning_C_C++_app/src/core/isotp/isotp.ts):
  - Multi-frame transport layer segmentation & reassembly.
  - Frame types: Single Frame (SF, $\le 7$ bytes), First Frame (FF, 12-bit DL), Consecutive Frame (CF, sequence number 1..15 -> 0..15), Flow Control (FC with Block Size BS and Separation Time STmin).
- [`src/core/uds/server.ts`](file:///g:/Learning_C_C++_app/src/core/uds/server.ts):
  - Virtual Diagnostic Server implementing ISO 14229-1.
  - SIDs supported: `$10` DiagnosticSessionControl, `$11` ECUReset, `$22` ReadDataByIdentifier, `$27` SecurityAccess, `$2E` WriteDataByIdentifier, `$31` RoutineControl, `$3E` TesterPresent.
  - Negative Response Codes: `0x10, 0x11, 0x12, 0x13, 0x22, 0x31, 0x33, 0x35, 0x36, 0x7E, 0x7F`.
  - SecurityAccess challenge-response seed/key algorithm (`Seed XOR 0xA5A55A5A` + rotate left 3).
  - S3server 5000ms session timeout and suppress-positive-response bit (`0x80`).
- [`simulators/uds/uds_server.py`](file:///g:/Learning_C_C++_app/simulators/uds/uds_server.py): Standalone interactive Python UDS server.

#### Task 3.4: Comprehensive Unit Test Suites (Skill: `test-master`)
- Built and ran 5 test suites covering 21 comprehensive test cases:
  1. `tests/unit/osek-scheduler.test.ts` (5 tests)
  2. `tests/unit/can-arbitration.test.ts` (4 tests)
  3. `tests/unit/j1939-decoder.test.ts` (3 tests)
  4. `tests/unit/isotp-transport.test.ts` (3 tests)
  5. `tests/unit/uds-server.test.ts` (6 tests)
- Master test runner: [`tests/unit/run-all-tests.ts`](file:///g:/Learning_C_C++_app/tests/unit/run-all-tests.ts)
- Execution Result: **5 suites, 21 unit tests, 21 PASSED, 0 FAILED (100% success rate)**.

---

## 3. Phase 3 Checklist (Completed)

| Task ID | Description | Primary Skills | Status |
| :--- | :--- | :--- | :--- |
| **Task 3.1** | Build OSEK Scheduler & Priority Ceiling Protocol pure state machine | `automotive-embedded`, `cpp-pro` | **Completed** |
| **Task 3.2** | Build CAN 2.0B / CAN FD & J1939 PGN/SPN extraction engine | `automotive-embedded`, `cpp-pro` | **Completed** |
| **Task 3.3** | Build ISO-TP multi-frame transport layer & UDS Virtual ECU | `automotive-embedded`, `python-pro` | **Completed** |
| **Task 3.4** | Execute unit test suites for all simulation engines | `test-master` | **Completed** |

---

### [Day 5-6 - 2026-11-25] Phase 4: Frontend UI & Interactive Dashboard — COMPLETED

#### Task 4.1: Design System & Tailwind Configuration (Skills: `ui-ux-pro-max`, `ui-styling`, `design-system`)
- Project setup: [`package.json`](file:///g:/Learning_C_C++_app/package.json), [`tsconfig.json`](file:///g:/Learning_C_C++_app/tsconfig.json), [`next.config.ts`](file:///g:/Learning_C_C++_app/next.config.ts), [`tailwind.config.ts`](file:///g:/Learning_C_C++_app/tailwind.config.ts), [`src/styles/globals.css`](file:///g:/Learning_C_C++_app/src/styles/globals.css).
- High-data-density dark theme (`#0d1117` base, `#161b22` card surface, JetBrains Mono monospace typography, protocol state tokens for CAN/OSEK/UDS/ISO-TP).
- Core UI primitives: [`src/lib/cn.ts`](file:///g:/Learning_C_C++_app/src/lib/cn.ts), [`src/lib/designTokens.ts`](file:///g:/Learning_C_C++_app/src/lib/designTokens.ts), [`src/components/ui/Badge.tsx`](file:///g:/Learning_C_C++_app/src/components/ui/Badge.tsx), [`src/components/ui/HexCell.tsx`](file:///g:/Learning_C_C++_app/src/components/ui/HexCell.tsx), [`src/components/ui/Panel.tsx`](file:///g:/Learning_C_C++_app/src/components/ui/Panel.tsx).

#### Task 4.2: Next.js App Shell, Lesson Viewer & SVG Gantt (Skills: `nextjs-developer`, `react-expert`)
- App Router shell: [`src/app/layout.tsx`](file:///g:/Learning_C_C++_app/src/app/layout.tsx), [`src/app/page.tsx`](file:///g:/Learning_C_C++_app/src/app/page.tsx), [`src/app/loading.tsx`](file:///g:/Learning_C_C++_app/src/app/loading.tsx), [`src/app/error.tsx`](file:///g:/Learning_C_C++_app/src/app/error.tsx), [`src/app/simulators/page.tsx`](file:///g:/Learning_C_C++_app/src/app/simulators/page.tsx).
- Server-rendered curriculum routes: [`src/app/curriculum/[module]/page.tsx`](file:///g:/Learning_C_C++_app/src/app/curriculum/%5Bmodule%5D/page.tsx) and [`src/app/curriculum/[module]/[lesson]/page.tsx`](file:///g:/Learning_C_C++_app/src/app/curriculum/%5Bmodule%5D/%5Blesson%5D/page.tsx).
- Navigation & domain components: [`Sidebar.tsx`](file:///g:/Learning_C_C++_app/src/components/layout/Sidebar.tsx), [`TopBar.tsx`](file:///g:/Learning_C_C++_app/src/components/layout/TopBar.tsx), [`PageWrapper.tsx`](file:///g:/Learning_C_C++_app/src/components/layout/PageWrapper.tsx), [`ModuleCard.tsx`](file:///g:/Learning_C_C++_app/src/components/domain/ModuleCard.tsx), [`LessonCard.tsx`](file:///g:/Learning_C_C++_app/src/components/domain/LessonCard.tsx), [`QuizBlock.tsx`](file:///g:/Learning_C_C++_app/src/components/domain/QuizBlock.tsx), [`OsekGantt.tsx`](file:///g:/Learning_C_C++_app/src/components/domain/OsekGantt.tsx) (pure SVG interactive timeline).

#### Task 4.3: Interactive Simulator Labs (Skill: `react-expert`)
- Shared visualizers: [`HexDump.tsx`](file:///g:/Learning_C_C++_app/src/components/domain/HexDump.tsx), [`BitField.tsx`](file:///g:/Learning_C_C++_app/src/components/domain/BitField.tsx), [`ConsoleLog.tsx`](file:///g:/Learning_C_C++_app/src/components/domain/ConsoleLog.tsx).
- Wired pure Phase 3 engines into 4 client-side interactive labs:
  1. [`src/app/simulators/osek/page.tsx`](file:///g:/Learning_C_C++_app/src/app/simulators/osek/page.tsx): OSEK Scheduler & PCP lab.
  2. [`src/app/simulators/can/page.tsx`](file:///g:/Learning_C_C++_app/src/app/simulators/can/page.tsx): CAN 2.0B/FD encoder, arbitration race & J1939 decoder lab.
  3. [`src/app/simulators/isotp/page.tsx`](file:///g:/Learning_C_C++_app/src/app/simulators/isotp/page.tsx): ISO-TP segmentation & flow control lab.
  4. [`src/app/simulators/uds/page.tsx`](file:///g:/Learning_C_C++_app/src/app/simulators/uds/page.tsx): UDS Virtual ECU diagnostic session & SecurityAccess lab.

---

## 3. Phase 4 Checklist (Completed)

| Task ID | Description | Primary Skills | Status |
| :--- | :--- | :--- | :--- |
| **Task 4.1** | Establish Tailwind CSS dark theme design system & tokens | `ui-ux-pro-max`, `ui-styling`, `design-system` | **Completed** |
| **Task 4.2** | Build Next.js App Router shell, lesson viewer & SVG Gantt | `nextjs-developer`, `react-expert` | **Completed** |
| **Task 4.3** | Integrate pure simulation engines into interactive lab views | `react-expert` | **Completed** |

---

## 4. Immediate Next Actions (Phase 5: STM32F407 Firmware Labs & Code Review)
1. **Task 5.1:** Write bare-metal STM32F407 startup code, linker script, and GPIO/CAN driver exercises (`firmware/startup/`, `firmware/drivers/`, `firmware/apps/`) using `embedded-systems` and `cpp-pro`.
2. **Task 5.2:** Apply `code-reviewer` to audit firmware lab code for MISRA C:2012 compliance, fixed-width types, and pointer safety.
3. **Task 5.3:** Build HardFault analysis and stack overflow detection lab scenarios using `debugging-wizard`.


---

### [2026-11-25] Phase 5: STM32F407 Firmware Labs & Code Review — COMPLETED

#### Task 5.1: STM32F407 Bare-Metal Firmware (Skills: `embedded-systems`, `cpp-pro`)

**Linker Script — `firmware/startup/stm32f407_flash.ld`:**
- MEMORY regions: FLASH (rx, 1024K @ 0x08000000), SRAM (rwx, 192K @ 0x20000000), CCM (rw, 64K @ 0x10000000).
- SECTIONS: `.isr_vector` (KEEP), `.text`, `.ARM.extab`, `.ARM` (exidx), `.data` (LMA=FLASH, VMA=SRAM), `.bss`, stack (`_heap_size = 0` — no dynamic memory), `.ccm_data`.
- Linker symbol exports: `_sidata`, `_sdata`, `_edata`, `_sbss`, `_ebss`, `_estack`.

**Startup Code — `firmware/startup/startup_stm32f407.c`:**
- Reset_Handler sequence: FPU enable (CPACR 0xE000ED88), VTOR set to 0x08000000, .data copy (FLASH→SRAM word-by-word), .bss zero-fill, SystemInit() call, main() call, infinite loop safety net.
- Full Cortex-M4 vector table (IRQ0–IRQ22 implemented; remainder with Default_Handler).
- `__attribute__((noreturn))` on Reset_Handler and Default_Handler.
- Weak aliases for all exception handlers.

**GPIO Driver — `firmware/drivers/gpio_driver.[h|c]`:**
- Register struct `GPIO_TypeDef_t` with volatile fields: MODER, OTYPER, OSPEEDR, PUPDR, IDR, ODR, BSRR, LCKR, AFR[2].
- `GPIO_Init()`: enables AHB1 clock via RCC->AHB1ENR, configures MODER (2-bit), OTYPER, OSPEEDR, PUPDR, AFR[0/1] (4-bit per pin).
- `GPIO_SetPin()` / `GPIO_ResetPin()`: **atomic via BSRR** (no read-modify-write).
- `GPIO_TogglePin()`: XOR on ODR (NOTE: document critical section requirement for multi-task use).
- `GPIO_ReadPin()`: reads IDR, returns GPIO_PinState_t enum.

**CAN Driver — `firmware/drivers/can_driver.[h|c]`:**
- Full bxCAN register struct: MCR, MSR, TSR, RF0R, RF1R, IER, ESR, BTR, sTxMailBox[3], sFIFOMailBox[2], FMR, FM1R, FS1R, FFA1R, FA1R, sFilterRegister[28].
- Bit timing: 500 Kbps @ 42 MHz APB1 → Prescaler=6, BS1=11 tq, BS2=2 tq, SJW=1 tq (derived in comments).
- `CAN_Init(loopback)`: PA11/PA12 GPIO AF9, bxCAN init+normal mode, filter bank 0 pass-all (FR1=FR2=0).
- `CAN_Transmit()`: finds free mailbox (TME0→TME1→TME2), packs TDLR/TDHR, sets TXRQ.
- `CAN_Receive()`: reads FIFO0 RIR/RDTR/RDLR/RDHR, releases RFOM0.
- `CAN_RxPending()`: returns RF0R.FMP0 (0–3 pending messages).

**LED Blink Lab — `firmware/apps/led_blink_lab.c`:**
- SysTick configured for 1 ms interrupt at 168 MHz (LOAD = 167,999).
- `g_systick_ms` volatile counter incremented in SysTick_Handler ISR.
- Main loop toggles PA5 every 500 ms by comparing `g_systick_ms - last_toggle_ms`.
- 5 lab exercise questions embedded in source (Q1–Q5 about AHB clock, MODER, volatile, SysTick).

**CAN Loopback Lab — `firmware/apps/can_loopback_lab.c`:**
- CAN_Init(1) enables loopback mode (BTR.LBKM bit 30).
- Transmits TEST_FRAME (ID=0x123, DLC=8, payload=0xDEADBEEF_CAFEBABE).
- Waits up to 10 ms for FIFO0 to receive the loopbacked frame.
- Verifies ID, DLC, and all 8 bytes; signals PASS (LED on) or FAIL (LED blinks).
- 5 lab exercise questions embedded (Q1–Q5 about loopback mode, bit timing, filter banks).

#### Task 5.2: MISRA C:2012 Audit (Skill: `code-reviewer`)

Audit report saved to: [`docs/phase5-misra-audit.md`](file:///g:/Learning_C_C++_app/docs/phase5-misra-audit.md)

**Key findings:**
- ✅ No Critical issues.
- ⚠️ 2 Major: `GPIO_TogglePin` ODR race (use IDR+BSRR for atomic toggle), CAN init spin loops lack watchdog kick.
- ⚠️ 3 Minor: vector table covers only 39/82 IRQs, magic numbers in BTR config, NULL constant via `<stddef.h>`.
- All MISRA Rule 21.3 (no malloc/free), 17.2 (no recursion), 4.6 (fixed-width types), 11.4 (volatile registers) — PASS.
- 2 documented deviations: Rule 11.3 (intentional null/unaligned pointer in hardfault_lab.c) and Rule 17.2 (intentional recursion in stack overflow scenario).

#### Task 5.3: HardFault Lab (Skill: `debugging-wizard`)

**HardFault Handler — `firmware/startup/hardfault_handler.c`:**
- Naked assembly trampoline: tests EXC_RETURN[2] to select MSP vs PSP, passes frame pointer to C handler.
- `HardFault_Handler_C()`: reads CFSR (0xE000ED28), HFSR (0xE000ED2C), BFAR (0xE000ED38), MMFAR (0xE000ED34).
- Stores fault record in `.noinit` ring buffer (`g_fault_log[16]`, `g_fault_count`) — survives soft reset.
- Debug build: `bkpt #0` for GDB halt. Release build: AIRCR SYSRESETREQ.
- `get_fault_count()` / `get_last_fault()` public API for lab test harness.
- CFSR bit definitions documented (MMFSR, BFSR, UFSR fields).

**HardFault Lab — `firmware/apps/hardfault_lab.c`:**
- Scenario 1 (LAB_SCENARIO=1): Null pointer dereference → BusFault PRECISERR, BFARVALID=1, BFAR=0x00000000.
- Scenario 2 (LAB_SCENARIO=2): Unaligned word access (IDR+1) → UsageFault UNALIGNED (bit 24), CCR.UNALIGN_TRP enabled.
- Scenario 3 (LAB_SCENARIO=3): Infinite recursion with 64-byte local array → BusFault STKERR when SP underflows SRAM.
- 2 s startup delay for debugger attach before triggering fault.
- 5 lab exercise questions (Q1–Q5 about CFSR/BFAR fields, EXC_RETURN, STKERR).
- MISRA deviations documented inline with `/* MISRA Deviation ... */` comments.

---

## 5. Phase 5 Checklist (Completed)

| Task ID | Description | Primary Skills | Status |
| :--- | :--- | :--- | :--- |
| **Task 5.1** | STM32F407 startup code, linker script, GPIO + CAN driver exercises | `embedded-systems`, `cpp-pro` | **Completed** |
| **Task 5.2** | MISRA C:2012 audit of all firmware lab code | `code-reviewer` | **Completed** |
| **Task 5.3** | HardFault analysis lab (CFSR/BFAR decode, stack overflow) | `debugging-wizard` | **Completed** |

---

## 6. Immediate Next Actions (Phase 6: Verification, Packaging & Delivery)
1. Bundle all phases into a distributable `.exe` launcher (tools/bootstrap.ps1 extended).
2. Write end-to-end integration tests.
3. Push all 5 completed phases to `origin/main` on GitHub.
4. Final documentation pass.


---

### [2026-12-02] Phase 6: Verification, Packaging & Delivery — COMPLETED

#### Task 6.1: Playwright E2E Verification (Skills: `playwright-expert`, `test-master`)
- Installed `@playwright/test` and Chromium browser binary.
- Created [`playwright.config.ts`](file:///g:/Learning_C_C++_app/playwright.config.ts) and Page Object Models in `tests/e2e/pages/`:
  - [`DashboardPage.ts`](file:///g:/Learning_C_C++_app/tests/e2e/pages/DashboardPage.ts), [`LessonPage.ts`](file:///g:/Learning_C_C++_app/tests/e2e/pages/LessonPage.ts), [`SimulatorsPage.ts`](file:///g:/Learning_C_C++_app/tests/e2e/pages/SimulatorsPage.ts).
- Created E2E specs [`curriculum.spec.ts`](file:///g:/Learning_C_C++_app/tests/e2e/curriculum.spec.ts) and [`simulators.spec.ts`](file:///g:/Learning_C_C++_app/tests/e2e/simulators.spec.ts).
- **Bug fixed during E2E:** Replaced `Date.now()` in initial SSR log state of `src/app/simulators/isotp/page.tsx` and `src/app/simulators/uds/page.tsx` with deterministic `0` to eliminate React hydration mismatch errors.
- **Verification result:** `npm.cmd run test:e2e` — **8/8 tests passed (10.1s)**. Content CI (`node scripts/validate-content.js`) — **7/7 lessons, 21/21 quizzes PASS**. Unit tests (`node tests/unit/run-all-tests.ts`) — **21/21 PASS**.

#### Task 6.2: Standalone Launcher & CI Packaging (Skills: `devops-engineer`, `cli-developer`)
- [`tools/launcher/main.go`](file:///g:/Learning_C_C++_app/tools/launcher/main.go) + [`tools/launcher/go.mod`](file:///g:/Learning_C_C++_app/tools/launcher/go.mod): Go CLI wrapper with `--help`, `--version`, `--check-only`, `--force-download`, `--port`, `--no-browser`, session-scoped `PATH` isolation, and graceful `SIGINT`/`SIGTERM` handling.
- [`tools/launcher.py`](file:///g:/Learning_C_C++_app/tools/launcher.py): Python/PyInstaller equivalent launcher.
- [`tools/build-launcher.ps1`](file:///g:/Learning_C_C++_app/tools/build-launcher.ps1): Builds `dist/automotive-learning-launcher.exe` via Go or PyInstaller *(note: `go` and `pyinstaller` are not installed on the current build host, so `.exe` compilation is wired in GitHub Actions `windows-latest` job)*.
- [`.github/workflows/ci.yml`](file:///g:/Learning_C_C++_app/.github/workflows/ci.yml): CI pipeline running content validation, unit tests, Playwright E2E, and Windows `.exe` artifact packaging.

#### Task 6.3: Pre-Mortem & Release Documentation (Skills: `the-fool`, `code-documenter`)
- [`docs/pre-mortem-evaluation.md`](file:///g:/Learning_C_C++_app/docs/pre-mortem-evaluation.md): Ranked failure narratives, early warning signs, mitigations, and v1.0.1 follow-ups (`tsc --noEmit` strictness cleanup & SHA-256 pinning in `bootstrap.ps1`).
- [`docs/release-notes.md`](file:///g:/Learning_C_C++_app/docs/release-notes.md): v1.0.0 release summary and quick-start commands.
- [`README.md`](file:///g:/Learning_C_C++_app/README.md): Updated all 6 roadmap phases to **Completed**.

---

## 7. Phase 6 Checklist (Completed)

| Task ID | Description | Primary Skills | Status |
| :--- | :--- | :--- | :--- |
| **Task 6.1** | Playwright E2E tests across learner workflows | `playwright-expert`, `test-master` | **Completed** |
| **Task 6.2** | Standalone `.exe` launcher wrapper & CI packaging | `devops-engineer`, `cli-developer` | **Completed** |
| **Task 6.3** | Pre-mortem evaluation & release documentation | `the-fool`, `code-documenter` | **Completed** |


---

### [2026-12-02] Curriculum Expansion (Modules 02–07) — COMPLETED
- Authored 6 new lessons + 18 quiz items across Modules 02–07:
  - `content/modules/02-mcu-fundamentals/mcu-nvic-dma-01.md` + `mcu-nvic-dma-01.quiz.json`
  - `content/modules/03-rtos-osek-trampoline/osek-tasks-pcp-01.md` + `osek-tasks-pcp-01.quiz.json`
  - `content/modules/04-automotive-networks/can-j1939-arbitration-01.md` + `can-j1939-arbitration-01.quiz.json`
  - `content/modules/05-diagnostics-uds/uds-isotp-sessions-01.md` + `uds-isotp-sessions-01.quiz.json`
  - `content/modules/06-autosar-classic/autosar-bsw-rte-01.md` + `autosar-bsw-rte-01.quiz.json`
  - `content/modules/07-safety-and-quality/iso26262-asil-misra-01.md` + `iso26262-asil-misra-01.quiz.json`
- Updated `src/app/page.tsx` and `src/components/layout/Sidebar.tsx` so all 8 modules are active (`13 / 39 Q`).
- Validated via `node scripts/validate-content.js`: **13 lessons, 39 quizzes, 0 errors (100% PASS)**.


---

### [2026-12-02] v1.0.1 Polish & Hardening — COMPLETED
- **TypeScript (`tsc --noEmit`):** Added missing `UdsVirtualEcu.tick(deltaMs)` method in `src/core/uds/server.ts`, added strict bounds/optional-property guards across curriculum & simulator pages, cleaned up `tsconfig.json`, and fixed `tests/unit/uds-server.test.ts` narrowing (`0 errors`). Added `npm run type-check` to `.github/workflows/ci.yml`.
- **Bootstrap Security:** Added SHA-256 checksum verification (`Get-FileHash -Algorithm SHA256`) to `tools/bootstrap.ps1`.
- **MISRA Audit Major Fixes:**
  - `firmware/drivers/gpio_driver.c`: `GPIO_TogglePin()` now uses atomic `BSRR` set/reset instead of `ODR ^=`.
  - `firmware/drivers/can_driver.c`: `CAN_Init()` now uses bounded `can_wait_for_flag()` timeout helper with IWDG watchdog hook instead of unbounded spin loops.
- **Verification:** `type-check` (0 errors), `validate-content.js` (13/13 lessons, 39/39 quizzes), `run-all-tests.ts` (21/21 unit tests), and `test:e2e` (8/8 Playwright tests).
