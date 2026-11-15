---
id: program-lifecycle-startup-01
module: program-lifecycle
title: "Startup Code Mechanics: Clocks, FPU, .data Copy, and .bss Zeroing"
level: intermediate
prereqs: [program-lifecycle-reset-01]
tags: [startup, data-copy, bss-zero, fpu-cpacr, flash-latency, stm32f407]
est_minutes: 25
sources:
  - "ARM Cortex-M4 Devices Generic User Guide (ARM DUI 0553B) Section 4.6 (CPACR)"
  - "STM32F407 Reference Manual (RM0090) Chapter 3: Embedded Flash Memory & Chapter 6: RCC"
  - "MISRA C:2012 Rule 9.1 (Mandatory: Variables shall not be used before initialization)"
simulator: cortex-m-register
quiz_ids:
  - program-lifecycle-startup-01-q01
  - program-lifecycle-startup-01-q02
  - program-lifecycle-startup-01-q03
exercise:
  language: c
  spec: |
    Implement the C startup initialization loop function `void crt0_init_memory(void)` that prepares
    RAM for C runtime execution before `main()` is entered.
    
    The function must:
    1. Copy initialized data from the flash Load Memory Address (`_sidata`) to the RAM Virtual Memory Address (`_sdata` through `_edata`).
    2. Zero out the uninitialized data segment (`.bss` from `_sbss` through `_ebss`).
    3. Use word-aligned 32-bit pointers for maximum copy efficiency and ECC memory safety.
  starter_code: |
    #include <stdint.h>

    /* Linker script boundary symbols (defined in STM32F407.ld) */
    extern uint32_t _sidata; /* Start of .data in FLASH (LMA) */
    extern uint32_t _sdata;  /* Start of .data in SRAM  (VMA) */
    extern uint32_t _edata;  /* End of .data in SRAM    (VMA) */
    extern uint32_t _sbss;   /* Start of .bss in SRAM   (VMA) */
    extern uint32_t _ebss;   /* End of .bss in SRAM     (VMA) */

    void crt0_init_memory(void) {
        /* TODO: 1. Copy .data from _sidata to _sdata.._edata */

        /* TODO: 2. Zero .bss from _sbss to _ebss */
    }
  hints:
    - "HINT 1 (Address of Symbols): Linker symbols have no allocated storage; their addresses are their values. Use '&_sidata', '&_sdata', etc."
    - "HINT 2 (32-bit Pointers): Cast symbols to 'uint32_t *' and copy/zero 4 bytes at a time until the destination pointer reaches the end symbol."
    - "HINT 3 (Loop Bounds): 'while (dst < &_edata) { *dst++ = *src++; }'"
  solution: |
    #include <stdint.h>

    extern uint32_t _sidata;
    extern uint32_t _sdata;
    extern uint32_t _edata;
    extern uint32_t _sbss;
    extern uint32_t _ebss;

    void crt0_init_memory(void) {
        uint32_t *src = &_sidata;
        uint32_t *dst = &_sdata;

        /* 1. Copy initialized .data section from Flash to SRAM */
        while (dst < &_edata) {
            *dst++ = *src++;
        }

        /* 2. Zero-fill the uninitialized .bss section in SRAM */
        dst = &_sbss;
        while (dst < &_ebss) {
            *dst++ = 0U;
        }
    }
---

## Concept

Between the `Reset_Handler` entry and `main()`, the C runtime environment must be constructed. Until this sequence completes, standard C language guarantees do not hold:
- Global variables with initial values (e.g., `uint32_t counter = 5;`) would read garbage if `.data` is not copied from flash.
- Zero-initialized variables (e.g., `static uint8_t rx_buffer[64];`) would contain unpredictable power-on SRAM noise if `.bss` is not zeroed.

### The Startup Sequence Checklist (Cortex-M4):

```mermaid
flowchart TD
    A["Hardware Reset Vector Fetch<br/>(MSP = vector[0], PC = vector[1])"] --> B["Reset_Handler Entry Point"]
    B --> C["Early Hardware Init (SystemInit)<br/>- Flash Wait States (LATENCY)<br/>- Clock Tree & PLL (168 MHz)<br/>- Enable FPU in CPACR (CP10/CP11)"]
    C --> D["Memory Runtime Setup (crt0)<br/>- Copy .data from Flash (LMA) to SRAM (VMA)<br/>- Zero .bss in SRAM"]
    D --> E["C/C++ Constructors<br/>- Call __libc_init_array (.init_array)"]
    E --> F["Enter main()"]
```

### 1. Flash Latency before Clock Acceleration
On the STM32F407, internal Flash access time is slower than the maximum core frequency (168 MHz). At 3.3V, zero wait-state (`0 WS`) Flash access is only valid up to 30 MHz. Before configuring the Phase-Locked Loop (PLL) to 168 MHz:
- You **must** set the Flash latency in `FLASH->ACR` (`0x40023C00`) to 5 wait states (`FLASH_ACR_LATENCY_5WS`, bits `[2:0] = 0b101`).
- **Golden Rule:** Increase Flash wait states *before* speeding up the clock tree; decrease clock frequency *before* reducing wait states. Violating this locks up the CPU instantly due to Flash access faults.

### 2. Coprocessor Access Control (FPU Enable)
The Cortex-M4F hardware Floating Point Unit (FPU) is disabled on reset for power-saving reasons. Any floating-point instruction (e.g. `VADD.F32`, or loading a `float` literal in a static constructor) executed while the FPU is disabled triggers a `NOCP` `UsageFault`.
The FPU is enabled via `SCB->CPACR` (`0xE000ED88`) by giving Full Access (`0b11`) to coprocessors CP10 and CP11:

```c
/* Enable CP10 and CP11 Full Access */
SCB->CPACR |= ((3UL << (10U * 2U)) | (3UL << (11U * 2U)));
__DSB();
__ISB();
```

---

## Concrete Example: Disassembly of .data Copy

Here is the exact assembly code generated for the `.data` copy loop:

```asm
; R0: pointer to _sidata (Flash Load Address)
; R1: pointer to _sdata  (SRAM Virtual Address)
; R2: pointer to _edata  (SRAM End Address)
CopyDataLoop:
    cmp   r1, r2
    bcs   CopyDataDone    ; If r1 >= r2, copy is finished
    ldr   r3, [r0], #4    ; Load 32-bit word from Flash, post-increment r0 by 4
    str   r3, [r1], #4    ; Store 32-bit word into SRAM, post-increment r1 by 4
    b     CopyDataLoop
CopyDataDone:
```

---

## Classic Pitfalls

1. **Using 8-bit Byte Copies on ECC RAM:**
   In automotive microcontrollers with ECC SRAM (such as TI TMS570, NXP S32K, or Infineon AURIX), performing byte stores (`STRB`) into uninitialized SRAM performs a read-modify-write inside the memory controller. Because the uninitialized RAM has invalid ECC parity bits, the initial read raises a fatal `BusFault`/trap. **Always use 32-bit or 64-bit aligned word copies.**
2. **Passing Symbols by Value Instead of Reference:**
   In C, `_sdata` is a linker label representing a memory address. Writing `dst = _sdata;` attempts to read the contents of RAM at address 0 and crashes. The correct syntax is `dst = &_sdata;`.
3. **Floating Point in Static Constructors Before FPU Enable:**
   If a C++ class with a static instance initializes a `float` or `double` inside `.init_array`, but `SystemInit()` has not enabled `CPACR`, the processor crashes with a `UsageFault` before reaching `main()`.

---

## Exercise

Implement `crt0_init_memory()` in the starter code above. Ensure word-aligned operations and exact boundary checks against the linker symbols.
