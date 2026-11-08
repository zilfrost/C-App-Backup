# CAN, CAN FD, J1939, ISO-TP, UDS, OBD

## Contents
1. CAN and CAN FD
2. J1939
3. ISO-TP (ISO 15765-2)
4. UDS (ISO 14229-1)
5. Common sequences
6. OBD-II
7. Tooling for exercises and simulators
8. Pitfalls and quiz seeds

## 1. CAN and CAN FD
- Arbitration is bitwise on the identifier: dominant (0) beats recessive (1), so the **lowest ID wins**. 11-bit (standard) or 29-bit (extended) IDs.
- Classic CAN: up to 8 data bytes, up to 1 Mbit/s. Error handling: bit, stuff, CRC, form and ACK errors; counters TEC/REC; states error-active, error-passive (counter > 127), bus-off (TEC > 255).
- Bit timing: time quanta, sync segment, propagation + phase segment 1, phase segment 2, sample point, SJW. Both nodes need compatible nominal rate and sample point.
- CAN FD: flags FDF (FD format), BRS (bit-rate switch: faster data phase), ESI (error state indicator). Up to 64 data bytes; data phase typically 2-5 Mbit/s. DLC mapping above 8: 9 -> 12, 10 -> 16, 11 -> 20, 12 -> 24, 13 -> 32, 14 -> 48, 15 -> 64 bytes. Needs transceivers rated for FD and a larger CRC.
- Remote frames are not allowed in CAN FD.

## 2. J1939 (heavy-duty vehicles, 250 kbit/s typical, 29-bit IDs)
- ID layout (29 bits): Priority (3) | Reserved (1) | Data Page (1) | PDU Format PF (8) | PDU Specific PS (8) | Source Address SA (8).
- **PDU1** (PF < 240): PS = destination address, PGN uses PS = 0 (peer-to-peer). **PDU2** (PF >= 240): PS = group extension, part of the PGN (broadcast).
- PGN = R/DP bits + PF + (PS if PDU2 else 0). Example: ID `0x18FEF100` -> priority 6, PF 0xFE, PS 0xF1, SA 0x00 -> PGN 0xFEF1 = 65265 (CCVS).
- Useful PGNs: Request 0xEA00 (59904), Address Claimed 0xEE00 (60928), TP.CM 0xEC00 (60416), TP.DT 0xEB00 (60160), ETP.CM 0xC800, ETP.DT 0xC700, EEC1 0xF004 (61444), DM1 active DTCs 0xFECA (65226).
- Special values: 8-bit parameter 0x00-0xFA valid, 0xFE error, 0xFF not available; 16-bit 0x0000-0xFAFF valid, 0xFExx error, 0xFFxx not available.
- **Transport protocol** (9-1785 bytes, 7 data bytes per packet): BAM (broadcast, control byte 32, packets spaced about 50-200 ms) and RTS/CTS (RTS 16, CTS 17, EndOfMsgACK 19, Abort 255). Extended TP (ETP) for larger payloads.
- **Address claim**: 64-bit NAME decides conflicts (lower NAME wins). Addresses 0-253 usable, 254 = null, 255 = global.
- DM1 content: lamp status bytes then DTCs of SPN (19 bits), FMI (5 bits), conversion method (1), occurrence count (7).
- Parameters are defined as SPNs with resolution/offset: physical = raw * resolution + offset.

## 3. ISO-TP (ISO 15765-2)
PCI first nibble: `0` single frame (SF), `1` first frame (FF), `2` consecutive frame (CF), `3` flow control (FC).
- SF: `0N` + N data bytes (classic CAN: N <= 7). On CAN FD with more than 7 bytes: byte 0 = `0x00`, byte 1 = length (escape).
- FF: `1L LL` = 12-bit total length, then data. CF: `2N` with sequence number N cycling 0-F (starts at 1 after FF).
- FC: `30` clear-to-send / `31` wait / `32` overflow, then BS (block size, 0 = no further FC) and STmin (`0x00-0x7F` ms, `0xF1-0xF9` = 100-900 us).
- Timeouts N_As, N_Ar, N_Bs, N_Br, N_Cs, N_Cr (typically 1 s class); sender must respect STmin.
- Addressing: normal (fixed 11-bit IDs per direction), normal fixed (29-bit J1939-style), extended (extra address byte), mixed.

## 4. UDS (ISO 14229-1)
Request: `SID [SubFunction] [data]`. Positive response: `SID + 0x40`. Negative: `7F SID NRC`. Bit 7 of the sub-function byte (`0x80`) = suppressPosRspMsgIndicationBit.

**Services**
| SID | Name | SID | Name |
|---|---|---|---|
| 0x10 | DiagnosticSessionControl | 0x2E | WriteDataByIdentifier |
| 0x11 | ECUReset | 0x2F | InputOutputControlByIdentifier |
| 0x14 | ClearDiagnosticInformation | 0x31 | RoutineControl |
| 0x19 | ReadDTCInformation | 0x34 | RequestDownload |
| 0x22 | ReadDataByIdentifier | 0x35 | RequestUpload |
| 0x23 | ReadMemoryByAddress | 0x36 | TransferData |
| 0x27 | SecurityAccess | 0x37 | RequestTransferExit |
| 0x28 | CommunicationControl | 0x3D | WriteMemoryByAddress |
| 0x2A | ReadDataByPeriodicIdentifier | 0x3E | TesterPresent |
| 0x2C | DynamicallyDefineDataIdentifier | 0x85 | ControlDTCSetting |
| 0x83 | AccessTimingParameter | 0x86 | ResponseOnEvent |
| 0x84 | SecuredDataTransmission | 0x87 | LinkControl |

**Sessions** (sub-function of 0x10): `01` default, `02` programming, `03` extended diagnostic; others OEM-specific. Non-default sessions fall back to default after S3 (about 5 s) without TesterPresent.

**NRCs**: 0x10 generalReject, 0x11 serviceNotSupported, 0x12 subFunctionNotSupported, 0x13 incorrectMessageLengthOrInvalidFormat, 0x14 responseTooLong, 0x21 busyRepeatRequest, 0x22 conditionsNotCorrect, 0x24 requestSequenceError, 0x31 requestOutOfRange, 0x33 securityAccessDenied, 0x35 invalidKey, 0x36 exceededNumberOfAttempts, 0x37 requiredTimeDelayNotExpired, 0x70 uploadDownloadNotAccepted, 0x71 transferDataSuspended, 0x72 generalProgrammingFailure, 0x73 wrongBlockSequenceCounter, 0x78 requestCorrectlyReceived-ResponsePending, 0x7E subFunctionNotSupportedInActiveSession, 0x7F serviceNotSupportedInActiveSession.

**Timing**: P2server about 50 ms default for the first response; after NRC 0x78 the server uses P2*server (about 5000 ms) for the next one; S3server about 5 s session timeout. Values can be changed via 0x83 or per OEM spec.

**Details worth knowing**
- DIDs: 0xF190 VIN, 0xF186 active diagnostic session, 0xF187 spare part number, 0xF189 application software version, 0xF18C ECU serial number. Other ranges are OEM/supplier defined.
- 0x27: odd sub-function = requestSeed (`27 01`), next even = sendKey (`27 02 <key>`). Seed of zero commonly means already unlocked. Attempt counters and delay timers trigger NRC 0x36/0x37.
- 0x19 sub-functions: `01` number of DTCs by status mask, `02` DTCs by status mask, `04` snapshot (freeze frame) by DTC, `06` extended data by DTC, `0A` supported DTCs.
- DTC = 3 bytes + 1 status byte. Status bits: 0 testFailed, 1 testFailedThisOperationCycle, 2 pendingDTC, 3 confirmedDTC, 4 testNotCompletedSinceLastClear, 5 testFailedSinceLastClear, 6 testNotCompletedThisOperationCycle, 7 warningIndicatorRequested.
- 0x31: sub-functions `01` start, `02` stop, `03` requestResults; routine IDs such as 0xFF00 eraseMemory are standardised, most others are OEM-defined.
- 0x34: dataFormatIdentifier, addressAndLengthFormatIdentifier (nibbles: size length / address length), address, size. Response gives maxNumberOfBlockLength. 0x36 uses a block sequence counter starting at 1, wrapping at 0xFF -> 0x00.
- Addressing: physical (point-to-point) vs functional (broadcast, no multi-frame, usually no negative responses for unsupported).

## 5. Common sequences
Flash download (OEM details vary): `10 03` -> check preconditions (`31 01 ...`) -> `85 02` (stop DTC setting) and `28 03 01` (disable normal comms) -> `10 02` -> `27 xx` seed/key -> write fingerprint (`2E`) -> `31 01 FF00` erase -> `34` -> repeated `36` -> `37` -> `31 01` checksum/signature check -> `31 01 FF01` dependency check -> `11 01` reset -> `10 01`, `28 00 01`, `85 01`.

Read VIN: request `22 F1 90`; positive response `62 F1 90 <17 bytes>` (ISO-TP multi-frame).
Reject example: `22 F1 90` in a locked state may return `7F 22 33`.

## 6. OBD-II
Functional request ID 0x7DF; physical requests 0x7E0-0x7E7 with responses 0x7E8-0x7EF (11-bit CAN). Mode 01 current data (e.g. PID 0x0C engine RPM = (256A + B) / 4), mode 03 stored DTCs, mode 04 clear DTCs, mode 09 vehicle info (VIN). Newer vehicles also expose WWH-OBD over UDS.

## 7. Tooling for exercises and simulators
- CANoe/CANalyzer: CAPL example
```
on message 0x123 { write("ID %x DLC %d B0=%02x", this.id, this.dlc, this.byte(0)); }
on key 'a' { message 0x7E0 m; m.dlc = 8; m.byte(0)=0x02; m.byte(1)=0x10; m.byte(2)=0x03; output(m); }
```
- Python: `python-can` (bus access, virtual bus), `cantools` (DBC/ARXML decoding), `can-isotp` and `udsoncan` (ISO-TP and UDS client), good for building a virtual ECU in a learning app without hardware.
- SocketCAN (`vcan0`) on Linux for loopback labs.

## 8. Pitfalls and quiz seeds
Pitfalls: mixing up J1939 PDU1/PDU2 when extracting the PGN; forgetting that CAN FD DLC > 8 is not a byte count; ignoring STmin; treating NRC 0x78 as a failure; sending 0x3E on the wrong addressing (functional vs physical); assuming a session persists without TesterPresent; using the wrong byte order for signals (Intel vs Motorola) when decoding DBC.

Quiz seeds:
- Which of two frames wins arbitration: ID 0x100 or 0x200? *(0x100, lower ID.)*
- Decode `0x18EA00F9`. *(Priority 6, PF 0xEA = Request PGN, PDU1 with destination 0x00, source 0xF9.)*
- What does `7F 31 24` mean? *(RoutineControl request sequence error.)*
- A CF has PCI `0x2B`. Which sequence number is that? *(11.)*
- Why does a response `7F 22 78` not mean failure? *(Response pending; the server will answer later within P2*.)*
