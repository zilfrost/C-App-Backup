---
id: firmware-volatile-01
module: firmware-c-cpp
title: "volatile and Memory-Mapped Registers"
level: intermediate
prereqs: [program-lifecycle-reset-01]
tags: [volatile, registers, misra, memory-mapped-io, c-language]
est_minutes: 20
sources:
  - "MISRA C:2012 Rule 8.6, Directive 4.3"
  - "ARM Cortex-M4 Devices Generic User Guide (ARM DUI 0553B) Section 3"
  - "C11 Standard ISO/IEC 9899:2011 Section 6.7.3 (Type qualifiers)"
simulator: cortex-m-register
quiz_ids:
  - firmware-volatile-01-q01
  - firmware-volatile-01-q02
  - firmware-volatile-01-q03
exercise:
  language: c
  spec: |
    The STM32F407 GPIO Port A Output Data Register (ODR) is at address 0x40020014.
    Write a function `toggle_pa5()` that toggles bit 5 of GPIOA ODR using
    read-modify-write with a bitmask. The function must compile correctly with
    `-O2` without the compiler optimizing away the register access.
  starter_code: |
    #include <stdint.h>

    /* TODO: Define GPIOA_ODR as a pointer to the hardware register */
    #define GPIOA_ODR  /* ??? */

    void toggle_pa5(void) {
        /* TODO: Toggle bit 5 using XOR bitmask */
    }
  hints:
    - "HINT 1 (Concept): The compiler must not cache the register value. Which C type qualifier prevents optimization of hardware register accesses?"
    - "HINT 2 (Approach): Cast the raw address 0x40020014 to a pointer of type volatile uint32_t*. Dereference it for the read-modify-write."
    - "HINT 3 (Partial): #define GPIOA_ODR  ((volatile uint32_t*)0x40020014U)  — then XOR with (1U << 5)."
  solution: |
    #include <stdint.h>

    #define GPIOA_ODR  ((volatile uint32_t*)0x40020014U)

    void toggle_pa5(void) {
        *GPIOA_ODR ^= (1U << 5);
    }
---

## Concept

On a bare-metal microcontroller, peripherals are controlled through **memory-mapped registers**: physical hardware registers that the CPU reads and writes using ordinary load/store instructions at fixed addresses. The STM32F407 GPIO Port A Output Data Register, for example, lives at address `0x40020014`. Writing a `1` to bit 5 drives PA5 high; XOR-ing that bit toggles the LED.

The fundamental problem: a compiler performing optimization (`-O2`, `-O3`) is allowed to assume that a variable's value cannot change outside of program control. If you write `uint32_t *reg = (uint32_t *)0x40020014;` and read `*reg` twice, the compiler may legally read it once, cache the result in a CPU register, and return the cached copy the second time — **never issuing a second load instruction**. The hardware may have changed the value between the two reads (an interrupt set a bit, a DMA write landed), but the CPU will not know.

The C standard provides one escape hatch: the **`volatile` type qualifier** (`C11 §6.7.3`). An access to a `volatile`-qualified object is a **side effect** that must not be reordered, omitted, or combined with other accesses. Every read issues a load; every write issues a store. That is exactly the semantics hardware registers require.

```c
/* Correct: volatile prevents the optimizer from caching the read */
#define GPIOA_ODR  ((volatile uint32_t *)0x40020014U)

void toggle_pa5(void) {
    *GPIOA_ODR ^= (1U << 5);   /* One LOAD, one XOR, one STORE — guaranteed */
}
```

MISRA C:2012 **Rule 8.6** requires that objects with external linkage have exactly one definition, and **Directive 4.3** requires that all accesses to hardware registers are through `volatile`-qualified lvalue expressions. Using a bare `uint32_t*` violates Directive 4.3 and is a mandatory MISRA deviation category.

---

## Concrete Example: Disassembly Proof

Given the target `arm-none-eabi-gcc -mcpu=cortex-m4 -O2`, the two versions produce measurably different output:

```c
/* BAD: non-volatile — the two reads may be merged into one */
uint32_t *bad = (uint32_t *)0x40020014U;
uint32_t a = *bad;
uint32_t b = *bad;   /* compiler may reuse value of 'a' */
```

```asm
; Compiler output (optimized): ONLY ONE LOAD
ldr  r0, =0x40020014
ldr  r1, [r0]        ; loads once
mov  r2, r1          ; 'b' is just a copy of 'a'
```

```c
/* GOOD: volatile — every access is a real memory transaction */
volatile uint32_t *good = (volatile uint32_t *)0x40020014U;
uint32_t a = *good;
uint32_t b = *good;
```

```asm
; Compiler output (optimized): TWO LOADS
ldr  r0, =0x40020014
ldr  r1, [r0]        ; first load
ldr  r2, [r0]        ; second load — cannot be elided
```

For the XOR toggle, the read-modify-write expands to exactly three instructions regardless of optimization level:
```asm
ldr  r0, =0x40020014   ; address of ODR
ldr  r1, [r0]          ; LOAD current ODR value
eor  r1, r1, #0x20     ; XOR with (1 << 5) = 0x20
str  r1, [r0]          ; STORE result back
```

---

## Classic Pitfalls

1. **Forgetting `volatile` on the pointer, not the pointed-to type.**
   `volatile uint32_t *p` qualifies the data as volatile (correct). `uint32_t * volatile p` qualifies the pointer itself as volatile (the pointer cannot be cached, but the data it points to still can — wrong for hardware registers).

2. **Using `int` instead of fixed-width types.**
   `int` is 16 or 32 bits depending on the platform. MISRA C:2012 Rule 10.1 and STM32 peripheral headers both require `uint32_t` (from `<stdint.h>`) to match the actual register width.

3. **Non-atomic read-modify-write in an ISR context.**
   `*GPIOA_ODR ^= (1U << 5)` is three instructions. An interrupt between the LOAD and the STORE will see stale data. Use the STM32's dedicated **BSRR** (Bit Set/Reset Register at `0x40020018`) for atomic single-bit control, or bracket with `__disable_irq()` / `__enable_irq()`.

4. **Applying `volatile` to every variable "just to be safe".**
   `volatile` forces the compiler to abandon a large category of legal optimizations (loop invariant hoisting, dead-store elimination). Apply it only where the value genuinely changes from outside program control: hardware registers, ISR-shared flags, `setjmp`/`longjmp` local variables.

---

## Exercise

> The STM32F407 GPIO Port A Output Data Register (ODR) is at address `0x40020014`. Write a function `toggle_pa5()` that toggles bit 5 of GPIOA ODR using read-modify-write with a bitmask. The function must compile correctly with `-O2` without the compiler optimizing away the register access.

See the exercise spec and starter code in the YAML frontmatter above.
