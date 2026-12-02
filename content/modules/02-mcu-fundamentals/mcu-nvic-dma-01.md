---
id: mcu-nvic-dma-01
module: mcu-fundamentals
title: "Cortex-M4 NVIC Interrupt Priorities, Preemption & DMA Coherency"
level: intermediate
prereqs:
  - program-lifecycle-reset-01
tags: [stm32f407, nvic, dma, interrupts, cortex-m4]
est_minutes: 25
sources:
  - "ARM Cortex-M4 Devices Generic User Guide (ARM DUI 0553B) Section 4.2 NVIC"
  - "STM32F407 Reference Manual (RM0090) Chapter 10 DMA & Chapter 12 Interrupts"
simulator: cortex-m-register
quiz_ids:
  - mcu-nvic-dma-01-q01
  - mcu-nvic-dma-01-q02
  - mcu-nvic-dma-01-q03
exercise:
  language: c
  spec: |
    On the STM32F407, NVIC priority registers (`NVIC_IPR[n]`) implement only the top 4 bits `[7:4]` (16 priority levels, `0x0` = highest, `0xF` = lowest).
    With `PRIGROUP = 3` (4-bit preemption priority, 0-bit subpriority), configure `CAN1_RX0_IRQn` (IRQ `20`) to preemption priority `2` and enable it in `NVIC_ISER[0]`.
  starter_code: |
    #include <stdint.h>

    #define NVIC_ISER0      (*(volatile uint32_t *)0xE000E100UL)
    #define NVIC_IPR_BASE   ((volatile uint8_t *)0xE000E400UL)
    #define CAN1_RX0_IRQN   (20U)

    void nvic_enable_can1_rx0(uint8_t priority) {
        /* TODO:
         * 1. Write priority shifted into top 4 bits [7:4] of NVIC_IPR_BASE[CAN1_RX0_IRQN]
         * 2. Enable IRQ 20 in NVIC_ISER0
         */
    }
  hints:
    - "HINT 1 (Priority Bits): STM32F407 implements 4 priority bits in the upper nibble [7:4], so priority 2 becomes (2U << 4U) = 0x20U."
    - "HINT 2 (Enable Bit): IRQ 20 belongs to NVIC_ISER0 (IRQs 0..31). Set bit (1UL << 20U)."
  solution: |
    #include <stdint.h>

    #define NVIC_ISER0      (*(volatile uint32_t *)0xE000E100UL)
    #define NVIC_IPR_BASE   ((volatile uint8_t *)0xE000E400UL)
    #define CAN1_RX0_IRQN   (20U)

    void nvic_enable_can1_rx0(uint8_t priority) {
        NVIC_IPR_BASE[CAN1_RX0_IRQN] = (uint8_t)((priority & 0x0FU) << 4U);
        NVIC_ISER0 = (1UL << CAN1_RX0_IRQN);
    }
---

# Cortex-M4 NVIC Interrupt Priorities, Preemption & DMA Coherency

On an automotive STM32F407 ECU, deterministic interrupt latency and zero-copy DMA transfers keep high-rate CAN frames and motor-control PWMs from missing deadlines.

## 1. NVIC Priority Encoding (ARMv7E-M)

Cortex-M4 uses **lower numerical value = higher urgency**:
- `0x00` is the highest configurable interrupt priority.
- STM32F407 implements **4 bits** (`[7:4]`) in each 8-bit `NVIC_IPR[n]` byte (`0xE000E400`), giving 16 levels (`0x00`, `0x10`, ..., `0xF0`).
- `SCB->AIRCR[10:8]` (`PRIGROUP`) splits those 4 bits between **preemption priority** (can interrupt an active ISR) and **subpriority** (tie-breaker when two pending IRQs arrive simultaneously).

## 2. Tail-Chaining & Late Arrival

When an ISR finishes and another interrupt is already pending, Cortex-M4 **tail-chains** directly into the next ISR in **6 clock cycles** instead of unstacking and re-stacking 8 registers (`R0-R3, R12, LR, PC, xPSR`).

## 3. DMA Transfers & Bus Matrix

STM32F407's DMA1/DMA2 controllers act as AHB bus masters:
- **CCM SRAM (`0x10000000`)** is **not** connected to the AHB bus matrix — DMA **cannot** read or write CCM. DMA buffers must reside in main SRAM (`0x20000000`).
- Always clear the stream's transfer-complete flag (`LIFCR`/`HIFCR`) before re-enabling `DMA_SxCR_EN`, and align multi-byte buffers to 4 bytes.

## Classic Pitfalls

1. **Forgetting the `<< 4` shift** when writing `NVIC_IPR[n]` directly (writing `2` sets `0x02`, which hardware masks to `0x00` = highest priority!).
2. **Placing DMA descriptors or RX ring buffers in CCM** (`0x10000000`), causing silent DMA bus transfer errors (`TEIF`).
