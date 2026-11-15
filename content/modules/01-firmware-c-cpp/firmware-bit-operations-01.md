---
id: firmware-bit-operations-01
module: firmware-c-cpp
title: "Bit Manipulation, Register Masks, and Atomic Bit Set/Reset"
level: intermediate
prereqs: [firmware-volatile-01]
tags: [bitwise, register-masks, bsrr-atomic, field-insertion, misra, stm32f407]
est_minutes: 25
sources:
  - "STM32F407 Reference Manual (RM0090) Chapter 8: General-Purpose I/Os (GPIO)"
  - "MISRA C:2012 Rule 10.1 (Operands of bitwise operators shall have appropriate essential type category)"
  - "MISRA C:2012 Rule 12.2 (The right hand operand of a shift operator shall lie between 0 and one less than the width)"
simulator: cortex-m-register
quiz_ids:
  - firmware-bit-operations-01-q01
  - firmware-bit-operations-01-q02
  - firmware-bit-operations-01-q03
exercise:
  language: c
  spec: |
    The STM32F407 CAN Controller 1 Master Control Register (`CAN1_MCR`) is at address `0x40006400`.
    Bit 0 is `INRQ` (Initialization Request) and Bit 1 is `SLEEP` (Sleep Mode Request).
    
    Write an atomic/safe helper function `can1_request_init_mode(void)` that:
    1. Sets the `INRQ` bit (bit 0) to 1.
    2. Clears the `SLEEP` bit (bit 1) to 0.
    3. Leaves all other configuration bits in `CAN1_MCR` unchanged.
    4. Complies with MISRA C:2012 by using unsigned suffix (`1U`) on literals and fixed-width types.
  starter_code: |
    #include <stdint.h>

    #define CAN1_MCR   (*(volatile uint32_t *)0x40006400UL)
    #define CAN_MCR_INRQ    (1UL << 0U)
    #define CAN_MCR_SLEEP   (1UL << 1U)

    void can1_request_init_mode(void) {
        /* TODO: Read-modify-write CAN1_MCR to set INRQ and clear SLEEP */
    }
  hints:
    - "HINT 1 (Bit Clear & Set): To clear bit 1, use '& ~(1UL << 1U)'. To set bit 0, use '| (1UL << 0U)'."
    - "HINT 2 (Combined Mask): You can combine them into a single read-modify-write: CAN1_MCR = (CAN1_MCR & ~CAN_MCR_SLEEP) | CAN_MCR_INRQ;"
    - "HINT 3 (MISRA Compliance): Ensure all literal shifts use unsigned operands (e.g. 1UL, ~CAN_MCR_SLEEP)."
  solution: |
    #include <stdint.h>

    #define CAN1_MCR   (*(volatile uint32_t *)0x40006400UL)
    #define CAN_MCR_INRQ    (1UL << 0U)
    #define CAN_MCR_SLEEP   (1UL << 1U)

    void can1_request_init_mode(void) {
        uint32_t reg_val = CAN1_MCR;
        reg_val &= ~CAN_MCR_SLEEP; /* Clear SLEEP */
        reg_val |= CAN_MCR_INRQ;   /* Set INRQ   */
        CAN1_MCR = reg_val;
    }
---

## Concept

In firmware development, configuring peripherals requires interacting with individual bits or multi-bit fields packed into 32-bit memory-mapped registers.

### 1. Fundamental Bitwise Idioms
All operations must use unsigned suffixes (`1U`, `1UL`) per MISRA C:2012 Rule 10.1 to avoid implementation-defined signed bit shifting.

| Operation | Canonical Idiom | Example (Bit 5) | Assembly Output |
| :--- | :--- | :--- | :--- |
| **Set Bit $N$** | `REG |= (1U << N);` | `GPIOA_ODR |= (1U << 5);` | `LDR`, `ORR`, `STR` |
| **Clear Bit $N$** | `REG &= ~(1U << N);` | `GPIOA_ODR &= ~(1U << 5);` | `LDR`, `BIC`, `STR` |
| **Toggle Bit $N$** | `REG ^= (1U << N);` | `GPIOA_ODR ^= (1U << 5);` | `LDR`, `EOR`, `STR` |
| **Test Bit $N$** | `((REG >> N) & 1U)` | `if (((GPIOA_IDR >> 5) & 1U) != 0U)` | `LDR`, `UBFX` or `LSRS` |

### 2. Multi-Bit Field Insertion and Extraction
When a peripheral parameter spans multiple bits (for example, GPIO Pin Mode in `GPIOx_MODER`, where each pin occupies 2 bits: `00` Input, `01` Output, `10` Alternate Function, `11` Analog):

```c
/* Configure Pin 9 Mode to Alternate Function (0b10) */
#define GPIO_MODER_MODE9_POS    (18U)                  /* 9 * 2 = 18 */
#define GPIO_MODER_MODE9_MASK   (0x3UL << GPIO_MODER_MODE9_POS)
#define GPIO_MODE_AF            (0x2UL)

/* Clear the 2-bit field, then insert new mode */
GPIOA->MODER = (GPIOA->MODER & ~GPIO_MODER_MODE9_MASK) | 
               ((GPIO_MODE_AF << GPIO_MODER_MODE9_POS) & GPIO_MODER_MODE9_MASK);
```

### 3. The Race Condition of Read-Modify-Write vs. Atomic BSRR
A standard read-modify-write (`REG |= (1U << 5)`) generates three separate assembly instructions: `LDR`, `ORR`, `STR`.
If an interrupt fires between `LDR` and `STR` and modifies another bit in the same register (e.g. Pin 6), the subsequent `STR` from the interrupted task will **overwrite and wipe out** the interrupt's modification!

To eliminate this concurrency race without disabling interrupts, the STM32F407 GPIO peripheral provides the **Bit Set/Reset Register (BSRR)** at offset `0x18`:
- Writing `1` to bits `[15:0]` (`BSx`) sets the corresponding ODR bit.
- Writing `1` to bits `[31:16]` (`BRx`) resets the corresponding ODR bit.
- Writing `0` to any bit in BSRR has no effect.

```c
/* Atomic Set PA5 (no LDR, no ORR — single STR instruction) */
GPIOA->BSRR = (1UL << 5U);

/* Atomic Clear PA5 (single STR instruction) */
GPIOA->BSRR = (1UL << (5U + 16U));
```

---

## Concrete Example: Assembly Comparison

```asm
; Non-Atomic Read-Modify-Write (Vulnerable to Preemption)
LDR  r0, =0x40020014   ; GPIOA_ODR
LDR  r1, [r0]          ; Step 1: Read
ORR  r1, r1, #0x20     ; Step 2: Modify (Set bit 5)
; <<-- INTERRUPT HERE modifying Pin 6 will be lost! -->>
STR  r1, [r0]          ; Step 3: Write back stale pin 6 state

; Atomic Single-Instruction Access via BSRR (Thread-Safe)
LDR  r0, =0x40020018   ; GPIOA_BSRR
MOV  r1, #0x20         ; Value: (1 << 5)
STR  r1, [r0]          ; Atomic single store — zero chance of race condition
```

---

## Classic Pitfalls

1. **Signed Constant Shifting (`1 << 31`):**
   In C, `1` is a signed `int` (32-bit signed). Shifting into bit 31 (`1 << 31`) is **undefined behavior** under C99/C11 and violates MISRA C:2012 Rule 10.1. Always use `1U << 31` or `1UL << 31`.
2. **Shift Exceeding Data Width:**
   Writing `val << 32` on a 32-bit register violates MISRA C:2012 Rule 12.2 and is undefined behavior in C. Compilers may evaluate it as a no-op or truncate the shift count modulo 32.
3. **Using Bit-Fields for Hardware Registers:**
   C standard does not specify whether bit-fields are allocated from LSB to MSB or MSB to LSB, nor does it guarantee alignment across word boundaries. Mapping hardware registers using struct bit-fields is compiler-dependent and non-portable.

---

## Exercise

Implement `can1_request_init_mode()` in the starter code above. Use bitmasks to clear `SLEEP` and set `INRQ` safely.
