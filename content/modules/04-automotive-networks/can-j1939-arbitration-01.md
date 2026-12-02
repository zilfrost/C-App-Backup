---
id: can-j1939-arbitration-01
module: automotive-networks
title: "CAN 2.0B Wired-AND Arbitration, Bit Stuffing & SAE J1939 PGN Decoding"
level: intermediate
prereqs:
  - mcu-nvic-dma-01
tags: [can, can-fd, j1939, arbitration, bit-stuffing]
est_minutes: 30
sources:
  - "ISO 11898-1:2015 (CAN Data Link Layer)"
  - "SAE J1939-21 Data Link Layer (PGN / PDU1 / PDU2)"
simulator: can-frame-builder
quiz_ids:
  - can-j1939-arbitration-01-q01
  - can-j1939-arbitration-01-q02
  - can-j1939-arbitration-01-q03
exercise:
  language: c
  spec: |
    Given a 29-bit SAE J1939 CAN identifier (`uint32_t can_id`), extract its 18-bit Parameter Group Number (`PGN`) according to SAE J1939-21:
    - Extract `DP` (bit 24), `PF` (bits `[23:16]`), and `PS` (bits `[15:8]`).
    - If `PF < 240` (`0xF0`, PDU1 peer-to-peer), `PS` is the Destination Address and is **excluded** from the PGN (low byte = `0x00`).
    - If `PF >= 240` (`0xF0`, PDU2 broadcast), `PS` is the Group Extension and is **included** in the PGN.
  starter_code: |
    #include <stdint.h>

    uint32_t j1939_extract_pgn(uint32_t can_id) {
        uint32_t dp = (can_id >> 24U) & 0x01U;
        uint32_t pf = (can_id >> 16U) & 0xFFU;
        uint32_t ps = (can_id >> 8U)  & 0xFFU;
        /* TODO: Return 18-bit PGN using PDU1 vs PDU2 rule */
        (void)dp; (void)pf; (void)ps;
        return 0U;
    }
  hints:
    - "HINT 1 (PDU1): When pf < 0xF0U, PGN = (dp << 16U) | (pf << 8U)."
    - "HINT 2 (PDU2): When pf >= 0xF0U, PGN = (dp << 16U) | (pf << 8U) | ps."
  solution: |
    #include <stdint.h>

    uint32_t j1939_extract_pgn(uint32_t can_id) {
        uint32_t dp = (can_id >> 24U) & 0x01U;
        uint32_t pf = (can_id >> 16U) & 0xFFU;
        uint32_t ps = (can_id >> 8U)  & 0xFFU;

        if (pf < 0xF0U) {
            return (dp << 16U) | (pf << 8U);
        }
        return (dp << 16U) | (pf << 8U) | ps;
    }
---

# CAN 2.0B Wired-AND Arbitration, Bit Stuffing & SAE J1939 PGN Decoding

Controller Area Network (**ISO 11898-1**) uses non-destructive bitwise arbitration so the highest-priority message wins the bus with zero lost frames.

## 1. Wired-AND Arbitration

- **Dominant (`0`)** overrides **Recessive (`1`)**.
- Every transmitter monitors the bus while sending the Identifier (`ID`). If a node transmits `1` (recessive) and reads `0` (dominant), it immediately loses arbitration and switches to receiver mode.
- Therefore, **numerically lower CAN IDs have higher bus priority** (e.g., `0x100` beats `0x200`).
- On the same 11-bit base ID, a **Standard frame (`IDE = 0`, dominant)** beats an **Extended frame (`IDE = 1`, recessive)**.

## 2. Bit Stuffing

To guarantee clock synchronization edges, CAN inserts a complementary **stuff bit** after every **5 consecutive identical bits** from `SOF` through `CRC` (excluding CRC delimiter, ACK, and EOF).

## 3. SAE J1939 29-Bit ID Layout

`[Priority (3)] [R (1)] [DP (1)] [PF (8)] [PS (8)] [SA (8)]`
- **PDU1 (`PF < 240` / `0xF0`):** Peer-to-peer; `PS` = Destination Address (`DA`). PGN = `(DP << 16) | (PF << 8)`.
- **PDU2 (`PF >= 240` / `0xF0`):** Broadcast; `PS` = Group Extension (`GE`). PGN = `(DP << 16) | (PF << 8) | PS`.
- Example: `0x18FEF100` → `PF = 0xFE` (`254 >= 240`, PDU2), `PS = 0xF1` → **PGN `0x00FEF1` (65265, CCVS)**, Source Address `0x00`.
