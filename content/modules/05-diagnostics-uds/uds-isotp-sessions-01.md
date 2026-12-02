---
id: uds-isotp-sessions-01
module: diagnostics-uds
title: "ISO-TP Multi-Frame Transport (ISO 15765-2) & UDS Diagnostics (ISO 14229-1)"
level: intermediate
prereqs:
  - can-j1939-arbitration-01
tags: [uds, isotp, diagnostics, security-access, nrc]
est_minutes: 30
sources:
  - "ISO 15765-2:2016 (ISO-TP Network & Transport Layer)"
  - "ISO 14229-1:2020 (Unified Diagnostic Services)"
simulator: uds-playground
quiz_ids:
  - uds-isotp-sessions-01-q01
  - uds-isotp-sessions-01-q02
  - uds-isotp-sessions-01-q03
exercise:
  language: c
  spec: |
    Implement a minimal UDS Negative Response helper `uds_build_nrc(uint8_t sid, uint8_t nrc, uint8_t *out_buf)` that writes the 3-byte ISO 14229-1 negative response (`0x7F`, `sid`, `nrc`) into `out_buf`.
    Also implement `uds_positive_sid(uint8_t req_sid)` returning `req_sid + 0x40U`.
  starter_code: |
    #include <stdint.h>

    uint8_t uds_positive_sid(uint8_t req_sid) {
        /* TODO: Positive response SID = req_sid + 0x40 */
        return 0U;
    }

    void uds_build_nrc(uint8_t sid, uint8_t nrc, uint8_t out_buf[3]) {
        /* TODO: Populate [0x7F, sid, nrc] */
    }
  hints:
    - "HINT 1 (Positive SID): In ISO 14229-1, e.g. 0x10 -> 0x50, 0x22 -> 0x62, 0x27 -> 0x67."
    - "HINT 2 (NRC Frame): Byte 0 is always 0x7F, Byte 1 is the rejected request SID, Byte 2 is the Negative Response Code."
  solution: |
    #include <stdint.h>

    uint8_t uds_positive_sid(uint8_t req_sid) {
        return (uint8_t)(req_sid + 0x40U);
    }

    void uds_build_nrc(uint8_t sid, uint8_t nrc, uint8_t out_buf[3]) {
        out_buf[0] = 0x7FU;
        out_buf[1] = sid;
        out_buf[2] = nrc;
    }
---

# ISO-TP Multi-Frame Transport & UDS Diagnostics (ISO 14229-1)

Classic CAN 2.0B payloads are capped at **8 bytes**, yet diagnostic services like reading a 17-byte VIN (`0x22 F1 90`) or flashing firmware require larger messages. **ISO-TP (ISO 15765-2)** bridges that gap underneath **UDS (ISO 14229-1)**.

## 1. ISO-TP PCI Byte Encoding (High Nibble)

| Frame Type | High Nibble | Layout |
| :--- | :--- | :--- |
| **Single Frame (SF)** | `0x0_` | `0x0L` (`L = 1..7`) + payload |
| **First Frame (FF)** | `0x1_` | `1L LL` (12-bit total length `8..4095`) + first 6 bytes |
| **Consecutive Frame (CF)** | `0x2_` | `2N` (`N = 1..F`, wraps `0x0`) + up to 7 bytes |
| **Flow Control (FC)** | `0x3_` | `3S BS STmin` (`S`: `0=CTS`, `1=WAIT`, `2=OVFLW`) |

## 2. UDS Diagnostic Services & NRCs

- **Positive Response:** `Request_SID + 0x40` (e.g., `0x10 03` → `0x50 03` Extended Diagnostic Session).
- **Negative Response:** `0x7F <Request_SID> <NRC>`:
  - `0x11` `serviceNotSupported`
  - `0x22` `conditionsNotCorrect`
  - `0x31` `requestOutOfRange` (e.g., unknown DID)
  - `0x33` `securityAccessDenied` (locked ECU)
  - `0x35` `invalidKey`
  - `0x78` `requestCorrectlyReceived-ResponsePending`
- **SecurityAccess (`0x27`):** `0x27 01` requests Seed (`0x67 01 <seed>`), tester computes key and sends `0x27 02 <key>` (`0x67 02` unlocks).
- **S3 Server Timer (`5000 ms`):** In non-default sessions, the ECU falls back to Default (`0x01`) unless `TesterPresent` (`0x3E 00` or `0x3E 80` with suppressPosRspMsgIndicationBit) arrives in time.
