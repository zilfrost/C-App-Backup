---
id: program-lifecycle-reset-01
module: program-lifecycle
title: "The Reset Sequence and Hardware Stacking on Cortex-M4"
level: intermediate
prereqs: []
tags: [cortex-m, reset-handler, vtor, nvic, hardware-stacking, stm32f407]
est_minutes: 25
sources:
  - "ARM Cortex-M4 Generic User Guide (ARM DUI 0553B) Section 2.1 - 2.3"
  - "STM32F407 Reference Manual (RM0090) Chapter 6: Reset and Clock Control"
  - "ARMv7-M Architecture Reference Manual (DDI 0403E.e) Section B1.5"
simulator: cortex-m-register
quiz_ids:
  - program-lifecycle-reset-01-q01
  - program-lifecycle-reset-01-q02
  - program-lifecycle-reset-01-q03
exercise:
  language: c
  spec: |
    On the STM32F407, the Vector Table Offset Register (VTOR) resides at address `0xE000ED08`.
    In an automotive bootloader architecture, after the bootloader verifies the flash application
    signature at offset `0x08008000`, it must update VTOR to point to the application vector table,
    re-initialize the Main Stack Pointer (MSP) from word 0 of the table, and branch to the reset handler
    at word 1 of the table.
    
    Implement `jump_to_app(uint32_t app_address)` in C using inline assembly or CMSIS primitives.
    Ensure VTOR is updated and the initial SP is loaded before branching to the reset vector.
  starter_code: |
    #include <stdint.h>

    #define SCB_VTOR   (*(volatile uint32_t *)0xE000ED08UL)

    void jump_to_app(uint32_t app_address) {
        /* TODO:
         * 1. Check stack pointer validity (must point to internal SRAM 0x20000000 - 0x20020000)
         * 2. Set SCB_VTOR to app_address
         * 3. Set MSP to (*(volatile uint32_t *)app_address)
         * 4. Branch to reset handler at (*(volatile uint32_t *)(app_address + 4U))
         */
    }
  hints:
    - "HINT 1 (Concept): Word 0 at app_address contains the Initial Stack Pointer value (MSP). Word 1 contains the entry point address (Reset_Handler)."
    - "HINT 2 (Approach): Use __set_MSP(*(volatile uint32_t *)app_address) or inline asm 'msr msp, r0'. Define a function pointer typedef void (*p_func)(void) for the reset handler."
    - "HINT 3 (Thumb Bit): ARM Cortex-M only executes in Thumb state. Ensure the reset vector function pointer has bit 0 set (LSB = 1), which standard function pointers in Cortex-M toolchains enforce."
  solution: |
    #include <stdint.h>

    #define SCB_VTOR   (*(volatile uint32_t *)0xE000ED08UL)
    typedef void (*app_entry_t)(void);

    void jump_to_app(uint32_t app_address) {
        uint32_t app_sp = *(volatile uint32_t *)app_address;
        uint32_t app_entry = *(volatile uint32_t *)(app_address + 4U);

        /* Guard: Validate MSP points inside STM32F407 SRAM (0x20000000 - 0x20020000) */
        if ((app_sp < 0x20000000UL) || (app_sp > 0x20020000UL)) {
            while (1) { /* Invalid image: trap */ }
        }

        /* 1. Update VTOR to new table */
        SCB_VTOR = app_address;

        /* 2. Set MSP to application initial SP */
        __asm volatile ("msr msp, %0" : : "r" (app_sp) : );

        /* 3. Branch to Reset Handler */
        app_entry_t start_app = (app_entry_t)app_entry;
        start_app();
    }
---

## Concept

On power-up or system reset (`NRST` pin released), the ARM Cortex-M4 CPU performs an autonomous hardware sequence before running any software:

1. **Hardware Vector Fetch:** The processor forces the Program Counter (`PC`) to fetch two consecutive 32-bit words starting at the boot base address (normally `0x00000000`, aliased to flash `0x08000000` on STM32F407 via `BOOT[1:0]` pins):
   - **Offset `0x00` (`vector[0]`):** Initial Main Stack Pointer (`MSP`). Loaded directly into the `SP_main` register.
   - **Offset `0x04` (`vector[1]`):** Reset Vector Address. Loaded into the Program Counter (`PC`). Bit 0 must be `1` (indicating Thumb mode).
2. **Execution Mode:** The core begins execution in **Privileged Thread Mode**, using the `MSP`.
3. **Execution State:** Bit `T` in `EPSR` (Execution Program Status Register) is set to 1. Cortex-M4 does **not** support ARM 32-bit state; executing an instruction with $T=0$ triggers an immediate `UsageFault` (`INVSTATE`).

```text
Memory Map at Reset (Flash 0x08000000 / Alias 0x00000000):
+-------------------------------+ 0x00000000 / 0x08000000
| Initial MSP Value (e.g. 0x20020000) |  <-- Loaded to SP
+-------------------------------+ 0x00000004 / 0x08000004
| Reset_Handler Address | 0x01  |  <-- Loaded to PC (Thumb bit set)
+-------------------------------+ 0x00000008 / 0x08000008
| NMI_Handler Address   | 0x01  |
+-------------------------------+ 0x0000000C / 0x0800000C
| HardFault_Handler Address | 0x01 |
+-------------------------------+
```

### The Vector Table Offset Register (VTOR)
By default, the vector table is expected at address `0x00000000`. In modern automotive ECUs with Over-The-Air (OTA) bootloaders, the application image is relocated to an upper flash sector (e.g., `0x08008000` or `0x08040000`).
The CPU locates interrupts via `SCB->VTOR` (`0xE000ED08`). When handing over execution from the bootloader to the application:
1. `SCB->VTOR` must be written with the application's base address.
2. The alignment constraint mandates that the lower bits of `VTOR` (bits `[6:0]` for standard tables, or higher depending on the number of NVIC IRQs) must be zero. On STM32F407, vector tables must be aligned to a minimum of 128 bytes (ideally 512-byte boundary).

---

## Concrete Example: Disassembly of Reset Entry

The following disassembly illustrates what the processor executes immediately after fetching the reset vector:

```asm
; Vector table in Flash (.isr_vector)
08000000:   00 00 02 20     ; Top of Stack: 0x20020000 (128 KB SRAM end)
08000004:   09 02 00 08     ; Reset_Handler: 0x08000208 | 1 (Thumb bit set)
08000008:   35 02 00 08     ; NMI_Handler
0800000c:   41 02 00 08     ; HardFault_Handler

; Reset Handler entry point (0x08000208)
Reset_Handler:
    ldr   sp, =_estack      ; Redundant safety reload of MSP (0x20020000)
    ldr   r0, =SystemInit   ; Early clock, FPU CPACR, bus configuration
    blx   r0
    ldr   r0, =__libc_init_array ; Run C/C++ static constructors
    blx   r0
    bl    main              ; Jump to C main()
    b     .                 ; Trap if main() ever returns (MISRA compliance)
```

---

## Classic Pitfalls

1. **Even Function Pointer in Vector Table (HardFault on Reset):**
   If a manual vector table has address `0x08000208` instead of `0x08000209` (missing Thumb bit `+1`), the hardware attempts to clear the `T` bit in `xPSR`, triggering an immediate `UsageFault` (`INVSTATE`) which escalates to a `HardFault` before instruction 1 is executed.
2. **Missing Memory Barrier after VTOR Relocation:**
   When remapping `VTOR`, always execute a Data Synchronization Barrier (`__DSB()`) and Instruction Synchronization Barrier (`__ISB()`). Without `ISB`, a pending interrupt arriving immediately after the store might fetch from the old vector table due to instruction pipeline prefetching.
3. **Bootloader Hand-off with Active Interrupts or SysTick:**
   If a bootloader enables interrupts (e.g. CAN or UART RX) or SysTick and jumps to the application without calling `__disable_irq()`, clearing pending NVIC flags (`NVIC->ICPR`), and stopping SysTick, the first pending interrupt will vector into uninitialized application RAM or crash before the application's C runtime is ready.
4. **Stack Pointer Pointing Outside Valid RAM:**
   If the first word of the vector table contains `0x00000000` (e.g., blank flash or wrong linker script symbol), the first `PUSH` or interrupt stacking writes to invalid memory, triggering an immediate BusFault/HardFault.

---

## Exercise

Complete the `jump_to_app` function in the starter code above. Ensure bounds-checking on the application MSP and atomic branch execution.
