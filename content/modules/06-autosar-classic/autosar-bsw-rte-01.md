---
id: autosar-bsw-rte-01
module: autosar-classic
title: "AUTOSAR Classic Layered Architecture: MCAL, BSW, RTE & Communication Stack"
level: intermediate
prereqs:
  - osek-tasks-pcp-01
  - can-j1939-arbitration-01
tags: [autosar, bsw, rte, mcal, com-stack]
est_minutes: 25
sources:
  - "AUTOSAR Classic Platform R22-11 Layered Software Architecture (EXP)"
  - "AUTOSAR Classic R22-11 Specification of CAN Interface (CanIf) & Diagnostic Communication Manager (Dcm)"
simulator: none
quiz_ids:
  - autosar-bsw-rte-01-q01
  - autosar-bsw-rte-01-q02
  - autosar-bsw-rte-01-q03
exercise:
  language: c
  spec: |
    In AUTOSAR Classic, Application Software Components (SW-Cs) never call MCAL or BSW drivers directly — they communicate exclusively through `Rte_Read_*` / `Rte_Write_*` ports.
    Complete the Runnable `Runnable_BrakeMonitor_10ms()` so it reads wheel speed via `Rte_Read_rpWheelSpeed_Value(&speed)` and writes a warning flag via `Rte_Write_ppBrakeWarn_Active(flag)` when `speed > 250U`.
  starter_code: |
    #include <stdint.h>

    typedef uint8_t Std_ReturnType;
    #define E_OK (0x00U)

    extern Std_ReturnType Rte_Read_rpWheelSpeed_Value(uint16_t *data);
    extern Std_ReturnType Rte_Write_ppBrakeWarn_Active(uint8_t data);

    void Runnable_BrakeMonitor_10ms(void) {
        uint16_t speed = 0U;
        /* TODO: Read speed via RTE, check speed > 250U, write 1U or 0U */
    }
  hints:
    - "HINT 1 (RTE Guard): Always check if Rte_Read_rpWheelSpeed_Value(&speed) == E_OK before acting on speed."
    - "HINT 2 (Write): Call (void)Rte_Write_ppBrakeWarn_Active((speed > 250U) ? 1U : 0U);"
  solution: |
    #include <stdint.h>

    typedef uint8_t Std_ReturnType;
    #define E_OK (0x00U)

    extern Std_ReturnType Rte_Read_rpWheelSpeed_Value(uint16_t *data);
    extern Std_ReturnType Rte_Write_ppBrakeWarn_Active(uint8_t data);

    void Runnable_BrakeMonitor_10ms(void) {
        uint16_t speed = 0U;
        if (Rte_Read_rpWheelSpeed_Value(&speed) == E_OK) {
            uint8_t warn = (speed > 250U) ? 1U : 0U;
            (void)Rte_Write_ppBrakeWarn_Active(warn);
        }
    }
---

# AUTOSAR Classic Layered Architecture: MCAL, BSW, RTE & Communication Stack

**AUTOSAR Classic (R22-11)** decouples hardware-independent Application Software Components (**SW-Cs**) from ECU hardware via the **Runtime Environment (RTE)** and standardized **Basic Software (BSW)** layers.

## 1. The Four Architectural Layers

1. **Application Layer (SW-Cs):** Runnables triggered by RTE events (timing, data-received, mode-switch). Zero direct hardware register access.
2. **Runtime Environment (RTE):** Generated from `.arxml` descriptions; maps SW-C ports to intra-ECU variables, inter-task OSEK/AUTOSAR OS activations, or COM signals.
3. **Basic Software (BSW):**
   - **Services Layer:** `OS` (AUTOSAR OS / OSEK superset), `Com`, `Dcm` (UDS server), `Dem` (DTCs), `NvM`, `EcuM`, `BswM`.
   - **ECU Abstraction Layer:** `CanIf`, `LinIf`, `IoHwAb`, `MemIf`.
   - **MCAL (Microcontroller Abstraction Layer):** `Can`, `Dio`, `Port`, `Adc`, `Gpt`, `Spi`.
4. **Microcontroller:** Physical silicon (e.g., STM32F407).

## 2. RX Signal & Diagnostic Path

- **Signal path (CAN → SW-C):** `Can_RxISR` → `CanIf_RxIndication()` → `PduR_CanIfRxIndication()` → `Com_RxIndication()` → `Rte_Read_*()` in SW-C Runnable.
- **Diagnostic path (CAN → UDS):** `CanIf_RxIndication()` → `PduR` → `CanTp_RxIndication()` (ISO-TP reassembly) → `PduR` → `Dcm_CopyRxData()` / `Dcm_TpRxIndication()`.

## Classic Pitfalls

1. **Calling MCAL (`Dio_WriteChannel`) directly from an SW-C** breaks AUTOSAR portability and fails architectural isolation reviews; route through `IoHwAb` + `RTE`.
2. **Confusing `PduR` routing**: `PduR` is a stateless PDU router linking `CanIf`/`CanTp` to `Com`/`Dcm` based on generated PDU IDs.
