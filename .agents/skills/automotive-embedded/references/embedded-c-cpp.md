# Embedded C/C++, Cortex-M, MISRA, Functional Safety

## Contents
1. C fundamentals that bite in firmware
2. Registers, volatile, bit manipulation
3. Interrupts and shared data
4. Memory: startup, linker, stack, heap
5. Cortex-M essentials
6. Automotive MCUs and safety hardware
7. MISRA and coding standards
8. C++ in embedded
9. ISO 26262 in practice
10. Testing and debugging
11. Quiz seeds

## 1. C fundamentals that bite in firmware
- Use `<stdint.h>` types; never rely on `int` width. Know integer promotion: `uint8_t a = 200, b = 100; a + b` is `int` 300, not 44. Cast deliberately before shifting or comparing.
- Signed overflow and shifting into the sign bit are undefined behaviour; unsigned arithmetic wraps.
- Struct layout depends on padding and alignment; do not overlay protocol frames on structs without explicit packing and endianness handling. Prefer explicit pack/unpack functions.
- Endianness: Cortex-M, AURIX and most targets are little-endian; CAN signal layouts can be either (Intel = little, Motorola = big in DBC).
- `const` data goes to flash; `static const` tables avoid RAM copies. `static` limits linkage; `extern` declared in headers only.
- Avoid `malloc`/`free` and recursion in series code; prefer static pools and bounded loops.

## 2. Registers, volatile, bit manipulation
- Memory-mapped registers: `#define REG (*(volatile uint32_t *)0x40021000u)`, or CMSIS-style struct overlays. `volatile` prevents the compiler from caching or eliding accesses; it does **not** make an access atomic or ordered with respect to other cores or DMA.
- Read-modify-write on a shared register is not atomic: guard it or use set/clear registers (BSRR, SET/CLR registers) where the hardware has them.
- Idioms: set `r |= (1u << n)`, clear `r &= ~(1u << n)`, toggle `r ^= (1u << n)`, test `(r >> n) & 1u`, field insert `r = (r & ~MASK) | ((v << POS) & MASK)`. Use `1u` literals, not `1`.
- Bit-fields are implementation-defined in layout: avoid them for hardware or wire formats.
- Memory barriers (`__DSB`, `__ISB`) matter after changing system registers (VTOR, MPU, NVIC enable) on Cortex-M.

## 3. Interrupts and shared data
- Keep ISRs short: acknowledge the source, capture data, set a flag/event, return.
- Data shared between ISR and main context: declare `volatile`, keep it single-word for atomic access, or protect with a critical section (disable interrupts briefly or use an OS resource). Multi-field data needs a double buffer, sequence counter or lock.
- No blocking calls, no `printf`, no heap in an ISR. Under an RTOS use only ISR-safe services (see ISR2 rules in `trampoline-os.md`).
- Priority inversion and latency: measure worst-case interrupt latency, nesting depth and stack use rather than guessing.

## 4. Memory: startup, linker, stack, heap
Full treatment (startup code, linker script, stack/heap mechanics, ISR entry, HardFault analysis): `program-lifecycle.md` and its full document.
- Reset sequence: vector table -> reset handler -> set stack pointer -> `SystemInit` (clocks, FPU, VTOR) -> copy `.data` from flash to RAM -> zero `.bss` -> C runtime init -> `main`.
- Sections: `.text` (code), `.rodata`, `.data` (initialised RAM), `.bss` (zeroed RAM), `.noinit` (survives reset, for crash logs), stack, optional heap. Linker script places them; learn to read the map file.
- Stack analysis: static call-graph tools plus stack painting at runtime (fill with a pattern, check the high-water mark). Each RTOS task/ISR has its own stack requirement.
- Alignment and placement attributes (`__attribute__((section(...)))`, `aligned`) are compiler-specific; isolate them in a compiler abstraction header.

## 5. Cortex-M essentials
- Modes and stacks: thread/handler mode; MSP and PSP. RTOS kernels run tasks on PSP and handlers on MSP.
- Exceptions: Reset, NMI, HardFault, MemManage, BusFault, UsageFault (M3/M4/M7), SVCall, PendSV, SysTick, then external IRQs via **NVIC**. Only the upper bits of each priority byte are implemented (device-defined); lower number = higher priority; priority grouping splits preempt vs sub-priority.
- Context switching idiom: SysTick sets PendSV pending; PendSV (lowest priority) saves/restores the remaining registers and swaps PSP. SVC is the system-call entry.
- Masks: `PRIMASK` (all but NMI/HardFault), `BASEPRI` (priority threshold, not on Cortex-M0), `FAULTMASK`.
- Fault debugging: on HardFault, read the stacked exception frame (R0-R3, R12, LR, PC, xPSR) and the CFSR/HFSR/MMFAR/BFAR registers; PC points near the faulting instruction.
- MPU: region-based access control, used by AUTOSAR OS memory protection; FPU lazy stacking affects stack size.

## 6. Automotive MCUs and safety hardware
- Common families: Infineon AURIX (TriCore, lockstep cores), NXP S32K (Cortex-M), Renesas RH850, STMicroelectronics Stellar/SPC5, TI Hercules/TMS570 (Cortex-R lockstep).
- Safety mechanisms: lockstep cores, ECC on RAM/flash, MPU, windowed watchdogs, clock and voltage monitors, BIST, fault collection units, end-to-end protection on communication.
- Typical peripherals for exercises: CAN/CAN FD controllers, LIN, FlexRay (legacy), Ethernet, ADC, PWM, timers with input capture, SPI to external devices.

## 7. MISRA and coding standards
- MISRA C:2012 (with amendments, and the newer MISRA C:2023 consolidation) classifies guidelines as mandatory, required, advisory; directives vs rules. Deviations need a documented permit.
- Examples (verify numbering for your edition): Rule 21.3 no `malloc`/`free`; Dir 4.12 no dynamic memory; Rule 17.2 no recursion; Rule 15.1 `goto` discouraged; Rule 16.4 every `switch` has a `default`; Rule 17.7 use the return value; Rule 8.13 pointers to `const` where possible; Rule 2.1 no unreachable code; essential-type rules (chapter 10) govern arithmetic and conversions.
- Tools: static analysers (Polyspace, Coverity, PC-lint, Klocwork, cppcheck with the MISRA add-on for learning) plus compiler flags `-Wall -Wextra -Wconversion`.
- Also relevant: CERT C, ISO/IEC TR 24772 and project-specific rules from the OEM or Tier-1.

## 8. C++ in embedded
- Typical constraints: no exceptions, no RTTI, no dynamic allocation after init, careful with static initialisation order. Compiler flags: `-fno-exceptions -fno-rtti`.
- Good uses: `constexpr`/`consteval` tables, `enum class`, `static_assert`, `std::array`, RAII for critical sections and peripheral locks, templates for zero-overhead register/pin abstractions, `[[nodiscard]]` on status returns.
- Standards: AUTOSAR C++14 guidelines were merged into **MISRA C++:2023**; use the latter for new work, and check your customer's required edition.
- Beware of hidden cost: virtual dispatch tables in flash, template bloat, `iostream`, `std::function`, and heap-backed containers.

## 9. ISO 26262 in practice
- ASIL A-D (D most stringent), plus QM. Derived from hazard analysis and risk assessment (severity, exposure, controllability). Decomposition and freedom from interference (memory, timing, information exchange) are the recurring themes for software.
- Process artefacts: safety plan, requirements with traceability (requirement -> design -> code -> test), reviews, static analysis, unit tests, structural coverage (statement/branch; MC/DC expected at higher ASILs), tool qualification where needed.
- Software architecture patterns: watchdog with deadline supervision, E2E protection, plausibility checks, redundant computation, safe state definition.
- Safe or standard code does not make a system "ASIL compliant": it is the process, evidence and system context that do. Never imply otherwise in lessons.

## 10. Testing and debugging
- Unit testing: Unity/CMock/Ceedling for C, GoogleTest for C++; mock the HAL. Coverage via gcov or vendor tools. Integration: SIL (simulation), PIL, HIL on a test bench with CANoe/vTESTstudio-style tooling.
- Debug tools: JTAG/SWD probes, Lauterbach Trace32, iSYSTEM winIDEA, SEGGER J-Link; trace (ETM/SWO/Nexus) for timing; logic analyser/scope for peripherals; CAN logs for communication problems.
- Techniques: reproduce with minimal case, check clocks first, verify linker map and stack usage, binary-search with breakpoints/trace, use assertions with a fault log in `.noinit` memory.

## 11. Quiz seeds
- What does `volatile` guarantee and not guarantee? *(Accesses are not optimised away or reordered by the compiler relative to other volatile accesses; no atomicity, no hardware ordering.)*
- What is `uint8_t a = 200, b = 100; (a + b)`? *(300 as `int`; narrowing back to `uint8_t` gives 44.)*
- Why does PendSV run at the lowest priority in an RTOS? *(So context switches never preempt other ISRs.)*
- What runs before `main` on a Cortex-M? *(Vector fetch, reset handler, `SystemInit`, `.data` copy, `.bss` zeroing, runtime init.)*
- Why avoid bit-fields for register maps? *(Layout and ordering are implementation-defined.)*
