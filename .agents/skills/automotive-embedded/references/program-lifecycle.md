# Program Lifecycle: Reset to main() and Beyond

## Contents
1. How to use this reference
2. Lifecycle at a glance
3. Startup checklist
4. Section index of the full document
5. Production gaps and hardening (additions to the full document)
6. Quiz seeds

## 1. How to use this reference
- `references/program-lifecycle-full.md` is the learner's own 2,400-line reference ("From Reset to main() and Beyond": Linux, RTOS, bare-metal, Classic AUTOSAR). It is bundled **unmodified**. Do not load it whole: read the line range for the section you need (index in section 4), e.g. with a line-range view.
- This file is the short guide: a comparison table, a startup checklist, and **section 5, which adds topics the full document covers thinly or not at all**. Where section 5 and the full document disagree, say so and let the learner decide; do not silently pick one.
- Examples in the full document are Arm Cortex-M (ARMv7-M / ARMv8-M) and x86-64 Linux; addresses and register names are illustrative. Real values come from the device reference manual.

## 2. Lifecycle at a glance

| | Bare-metal MCU | MCU + RTOS (FreeRTOS style) | Classic AUTOSAR ECU | Linux process |
|---|---|---|---|---|
| First code | Reset handler (vector[1]), SP from vector[0] | same | startup code, then `main` | kernel `execve`, then `ld.so` / `_start` |
| Before `main` | clocks/FPU/ECC init, copy `.data`, zero `.bss`, `.init_array` | same | same, plus ECC RAM init and section mapping via `MemMap.h` | libc init, constructors |
| `main` does | init peripherals, enter super-loop | create tasks/queues, start scheduler (never returns) | `EcuM_Init()` (StartPreOS), then `StartOS(mode)` | application logic |
| Tasks come from | none (loop + ISRs) | runtime creation (static or dynamic) | static OS configuration (OIL/ARXML), see `trampoline-os.md` | `fork`/threads |
| After scheduler start | n/a | tick + PendSV context switches | OS tasks run BSW `MainFunction`s and RTE runnables; EcuM startup phase II runs in a task | scheduler is the kernel |
| End | never returns (or defined terminal state) | never returns | shutdown via EcuM/`ShutdownOS` | `exit` and handlers |

## 3. Startup checklist (Cortex-M style)
1. Hardware loads MSP from vector[0] and jumps to vector[1]. Confirm VTOR points at the intended table (essential after a bootloader hand-off).
2. Early init **without global variables and without touching RAM that is not yet initialised**: watchdog policy, flash wait states **before** raising the clock, clock tree/PLL, FPU enable (CPACR), MPU/cache configuration, ECC RAM initialisation.
3. Read and store the reset cause **before** clearing the status flags; keep it in a `.noinit` variable.
4. Copy `.data` from its flash load address to RAM; zero `.bss`.
5. Run C library and C++ initialisers (`.init_array`). Static constructors must not depend on hardware that is not yet configured and should not allocate.
6. Enter `main`. Decide on the terminal behaviour if `main` ever returns (full doc 8.3-8.4).

## 4. Section index of the full document (line ranges in `program-lifecycle-full.md`)

| Topic | Lines |
|---|---|
| 1 Execution flow, fetch-decode-execute, PC | 34-179 |
| 2 Who calls `main()`: Linux, bare-metal, summary | 180-345 |
| 3 Startup code: Reset_Handler (3.2 at 364), startup tasks (3.3 at 445), timeline (3.4 at 547) | 346-559 |
| 4 Linker scripts, memory map, stack/heap (4.3 script at 618, full script at 637, 4.8 stack/heap at 878) | 560-1066 |
| 5 Interrupts and ISRs (vector table 1082, HW stacking 1137, writing an ISR 1256) | 1067-1316 |
| 6 ABI, stack frames, HardFault unwinding (6.7 at 1515), call limits and overflow (6.8 at 1598), controlling stack usage (6.9 at 1789) | 1317-1841 |
| 7 Linux vs RTOS vs AUTOSAR (7.2 RTOS at 1895, 7.3 AUTOSAR at 1986, side-by-side at 2126) | 1842-2147 |
| 8 Bare-metal run-time model, `main` returning (2229), hardening (2289) | 2148-2303 |
| 9 Appendices: A timeline 2306, B pitfalls 2320, C toolchain cheat-sheet 2342, D glossary 2376, E references 2409 | 2304-2428 |

## 5. Production gaps and hardening (additions)
Already covered well in the full document, so only referenced here: Armv8-M stack-limit registers `MSPLIM`/`PSPLIM` and MPU guards (about lines 1713 and 1812), the existence of ECC RAM initialisation (line 464), `.ARM.exidx` placement in the linker script (line 688). The topics below are thin or absent there.

### 5.1 Cache coherency and DMA (Cortex-M7, M55/M85, Cortex-R, Cortex-A)
- CPU caches and DMA do not see each other. **Tx**: after the CPU fills the buffer, *clean* (write back) the cache lines, then start DMA; otherwise DMA sends stale RAM. **Rx**: DMA overwrites RAM, so *invalidate* the lines before the CPU reads, otherwise the CPU reads stale cache data.
- Also protect the start of Rx DMA: if the CPU wrote to the buffer earlier, a dirty line can be evicted during the transfer and overwrite received data. Clean (or clean+invalidate) before starting Rx, invalidate after completion.
- **Alignment**: buffer start and size must be multiples of the cache line (32 bytes on Cortex-M7; 64 on M55/M85, check the TRM). A buffer that shares a line with other variables can corrupt them when the line is invalidated.
- CMSIS helpers: `SCB_CleanDCache_by_Addr`, `SCB_InvalidateDCache_by_Addr`, `SCB_CleanInvalidateDCache_by_Addr`. If hand-rolled, order the maintenance with `DSB` before starting the DMA.
- Often better than maintenance: put DMA buffers in a **non-cacheable MPU region** (or write-through region for Tx-only data). Tightly coupled memory is not cached but not every DMA master can reach it; check the bus matrix. Write-through avoids cleaning for Tx but does not remove the need to invalidate for Rx.
- Shared memory between two cores of different architectures (e.g. M7 + M4) is typically **not coherent**: use a non-cacheable region plus a hardware semaphore or mailbox.
- Debug symptoms: data correct at low speed or with cache disabled, intermittent corruption near buffer boundaries, DMA results one transfer behind.

### 5.2 Hardware stack protection by architecture
- `MSPLIM`/`PSPLIM` exist on **ARMv8-M only** (Cortex-M23/M33/M55/M85). Overflow raises UsageFault `STKOF` on Mainline cores and escalates to HardFault on Baseline cores. They do **not** exist on ARMv7-M (Cortex-M3/M4/M7).
- On ARMv7-M use an **MPU guard region** (no-access region below each stack; regions must be size-aligned, minimum 32 bytes) reconfigured per task by an MPU-aware RTOS port, plus stack painting with a high-water-mark check, `-fstack-usage` / `-Wstack-usage=`, and RTOS overflow hooks.
- AUTOSAR OS SC3/SC4 memory protection gives per-task/ISR stack and data protection and reports through `ProtectionHook`.

### 5.3 Multi-core and AMP bootstrapping
- Typical pattern: boot ROM starts the primary core; secondary cores stay in reset, clock-gated or in a low-power wait until the primary finishes **critical init** (clock tree, ECC RAM init including shared RAM, MPU, locks for shared resources). The release mechanism is device-specific (boot configuration bits, a core-release register, hardware semaphores/mailboxes, PSCI `CPU_ON` on Cortex-A): read the SoC boot chapter.
- Spin-wait pattern for a secondary core: loop on a flag in **shared, non-cacheable** memory and `WFE`; the primary sets the flag, issues `DSB`, then `SEV`. Always re-check the flag after waking (`WFE` can wake spuriously).
- Each core needs its own stack, vector table (VTOR or equivalent), per-core data sections and startup path. **Only one core initialises shared `.data`/`.bss`**; a secondary that re-zeroes `.bss` wipes live state.
- Releasing a secondary core too early produces races on half-initialised peripherals, unprotected shared data and immediate fault traps.
- Classic AUTOSAR: the master core runs `EcuM_Init`, starts the other cores with `StartCore`, and every AUTOSAR core calls `StartOS`. The OS synchronises their start; check your release's OS specification for the exact rules and for non-AUTOSAR cores (`StartNonAutosarCore`).

### 5.4 ECC and parity RAM initialisation
- ECC SRAM (AURIX, TMS570, S32K, SPC5) powers up with invalid check bits. The first *read* of an uninitialised word can raise an uncorrectable ECC/bus error (BusFault on Cortex-M, a trap on TriCore, platform-specific elsewhere).
- Subtle: **writes narrower than the ECC granule** (often 32 or 64 bits) are read-modify-write inside the memory, so a byte or halfword store into uninitialised RAM can fault too. Initialise with **full-width, aligned stores** (e.g. store-multiple or 64-bit stores) or the hardware init engine (MBIST/memory-init controller where available).
- The init routine must run **without using the stack** (a function call pushes to uninitialised RAM) or with a small pre-initialised stack, and must finish before `.data` copy, `.bss` zeroing or any C code.
- Afterwards clear latched ECC/safety-monitor flags set during init, then enable ECC error reporting.
- Large RAM can take long enough to trip a watchdog: service it inside the init loop or configure a longer timeout during startup.

### 5.5 C++ runtime and exceptions
- Many automotive projects disable exceptions for determinism; AUTOSAR C++14 and MISRA C++:2023 regulate them rather than uniformly ban them, so follow the project rule. Throw/catch time is hard to bound for WCET; `new`/`delete` after init and `dynamic_cast` are also commonly forbidden.
- Typical flags: `-fno-exceptions -fno-rtti -fno-threadsafe-statics -ffunction-sections -fdata-sections` with `-Wl,--gc-sections`; add `-fno-unwind-tables -fno-asynchronous-unwind-tables` to stop unwind tables in your own objects. `-fno-threadsafe-statics` removes the guard calls but makes function-local statics non-thread-safe: only use it when that is acceptable.
- `.ARM.exidx`/`.ARM.extab` sections may still appear because library objects carry entries and the linker script places them. Their presence is not proof that exceptions are used: **verify**, e.g. `arm-none-eabi-nm -C app.elf | grep -E '__cxa_|_Unwind_|operator new|__verbose_terminate_handler'` and inspect the map file.
- Standard-library features that throw (`std::function`, `vector::at`, `std::string` growth) pull in the exception runtime and heap. Prefer fixed-capacity containers.
- Static initialisation: constructors run from `.init_array` before `main` and in an unspecified order across translation units. Prefer `constexpr`/`constinit` data; never construct objects that touch unconfigured clocks or peripherals.

### 5.6 Other startup and hand-off risks
- **Clock/flash order**: raise flash wait states before raising SYSCLK, and lower the clock before reducing them.
- **Bootloader to application hand-off**: disable interrupts, stop SysTick and DMA, clear pending/enabled NVIC bits, set VTOR to the application table (alignment depends on the number of vectors), load MSP from the application's vector[0], branch to vector[1]; clean/invalidate caches if code was just written to flash or RAM.
- **Reset cause and `.noinit`**: capture the reset flags before clearing them, and keep fault logs in a `.noinit` section that startup does not zero.
- **FPU**: enable CP10/CP11 before the first floating-point instruction (including constructors). With the FPU, exception frames can grow to 26 words (lazy stacking), which changes stack budgets for every task and ISR level.
- **Watchdog window**: a windowed watchdog can fault on an early refresh as well as a late one; define who services it during startup.

## 6. Quiz seeds
- Why does a Cortex-M7 DMA transmit stale data without a cache clean? *(The CPU data is still in dirty cache lines; DMA reads RAM.)*
- Why must DMA buffers be cache-line aligned? *(Invalidation works on whole lines and can discard neighbouring variables.)*
- Which Cortex-M families have `MSPLIM`? *(ARMv8-M: M23, M33, M55, M85; not M3/M4/M7.)*
- Why can zeroing `.bss` with byte stores fault on ECC RAM that has never been written? *(Sub-granule writes become read-modify-write and read invalid ECC.)*
- What must a secondary core not do at startup? *(Re-initialise shared `.data`/`.bss` that the primary core already set up.)*
- How do you prove a C++ image has no exception runtime? *(Check the symbol table and map for `__cxa_`, `_Unwind_`, terminate handler and `operator new`.)*
