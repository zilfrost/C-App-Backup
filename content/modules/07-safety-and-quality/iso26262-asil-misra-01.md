---
id: iso26262-asil-misra-01
module: safety-and-quality
title: "ISO 26262 Functional Safety (ASIL, FFI) & MISRA C:2012 Verification"
level: advanced
prereqs:
  - firmware-misra-rules-01
tags: [iso-26262, asil, misra, safety, mc-dc]
est_minutes: 25
sources:
  - "ISO 26262-6:2018 (Product Development at the Software Level)"
  - "MISRA C:2012 Guidelines for the Use of the C Language in Critical Systems"
simulator: none
quiz_ids:
  - iso26262-asil-misra-01-q01
  - iso26262-asil-misra-01-q02
  - iso26262-asil-misra-01-q03
exercise:
  language: c
  spec: |
    Refactor the following MISRA C:2012 non-compliant helper to satisfy:
    - Rule 4.6 (fixed-width types)
    - Rule 16.4 (every `switch` must have a `default` clause)
    - Rule 17.7 (do not silently discard non-void return values)
    - Rule 21.3 (zero dynamic allocation)
  starter_code: |
    #include <stdlib.h>

    int get_timeout_ms(int mode) {
        switch (mode) {
            case 0: return 100;
            case 1: return 500;
        }
    }
  hints:
    - "HINT 1 (Types): Replace int with uint8_t / uint32_t from <stdint.h> and remove <stdlib.h>."
    - "HINT 2 (Default): Add a default: return 0U; branch so all switch cases are handled deterministically."
  solution: |
    #include <stdint.h>

    uint32_t get_timeout_ms(uint8_t mode) {
        uint32_t timeout_ms = 0U;
        switch (mode) {
            case 0U:
                timeout_ms = 100U;
                break;
            case 1U:
                timeout_ms = 500U;
                break;
            default:
                timeout_ms = 0U;
                break;
        }
        return timeout_ms;
    }
---

# ISO 26262 Functional Safety (ASIL, FFI) & MISRA C:2012 Verification

In automotive software, functional safety (**ISO 26262:2018**) is a **lifecycle and process requirement** — no single C snippet or compiler flag guarantees ASIL compliance on its own.

## 1. ASIL Levels & Software Rigor (ISO 26262-6)

- **QM → ASIL A → B → C → D** (highest integrity, e.g., braking/steering torque path).
- Higher ASILs mandate stricter structural coverage at unit/integration test:
  - **ASIL A/B:** Statement & Branch coverage.
  - **ASIL C/D:** **MC/DC** (Modified Condition/Decision Coverage) — every boolean sub-condition must independently affect the decision outcome.

## 2. Freedom From Interference (FFI)

When mixing **QM** (e.g., logging/infotainment) and **ASIL-D** software on one MCU, **Freedom From Interference** requires process/hardware mechanisms across three dimensions:
- **Spatial (Memory):** Hardware **MPU** (Memory Protection Unit) prevents QM tasks from writing ASIL-D RAM/peripherals.
- **Temporal (Timing):** Watchdogs (`IWDG`/`WWDG`) and OS timing protection prevent QM tasks from starving ASIL-D deadlines.
- **Communication:** End-to-End (**E2E**) protection (CRC + alive counter + data ID) detects corrupted or stale messages.

## 3. MISRA C:2012 Core Safety Rules

- **Rule 21.3 (Required):** No `<stdlib.h>` `malloc`/`calloc`/`realloc`/`free` — deterministic static memory only.
- **Rule 17.2 (Required):** No direct or indirect recursion — stack depth must be statically boundable.
- **Rule 16.4 (Required):** Every `switch` statement must include a `default` branch.
- **Rule 15.5 (Advisory):** Single exit point per function (or explicitly documented defensive early returns).
