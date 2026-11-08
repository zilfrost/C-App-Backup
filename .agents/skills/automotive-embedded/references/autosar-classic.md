# AUTOSAR Classic Platform

## Contents
1. Big picture
2. Layered architecture and key modules
3. Communication stack
4. Diagnostic stack
5. Memory, mode and safety modules
6. RTE and software components
7. Methodology and configuration flow
8. Coding conventions
9. Classic vs Adaptive
10. Pitfalls and quiz seeds

## 1. Big picture
Classic Platform = statically configured, C-based, for deeply embedded ECUs with hard real-time needs. The application is split into **software components (SWCs)** that talk only through the **RTE**; hardware and OS details sit in the **Basic Software (BSW)** below. Everything is configured offline (ARXML), then code is generated. Specifications are free at autosar.org; always name the release (R19-11, R22-11, R24-11...).

## 2. Layered architecture and key modules

| Layer | Contents (examples) |
|---|---|
| Application | SWCs (application, sensor/actuator, composition) |
| RTE | generated middleware: ports, runnables, events, scheduling hooks |
| Services | OS, EcuM, BswM, ComM, Com, PduR, Dcm, Dem, Det, NvM, WdgM, FiM, Csm, SecOC |
| ECU abstraction | CanIf, LinIf, EthIf, MemIf, Fee/Ea, IoHwAb, WdgIf |
| MCAL | Can, Lin, Eth, Spi, Adc, Pwm, Dio, Port, Mcu, Gpt, Fls, Eep, Wdg drivers (silicon-vendor delivered) |
| Complex Drivers | non-standard hardware or timing-critical logic |
| Microcontroller | the silicon |

The OS in Classic AUTOSAR is OSEK-derived (see `trampoline-os.md`): RTE maps runnables onto OS tasks, and BSW modules expose `Xxx_MainFunction()` calls that the scheduler (SchM) invokes periodically.

## 3. Communication stack (CAN example)
- **Tx path**: SWC -> RTE -> `Com` (signal packing, I-PDU, transmission modes) -> `PduR` (routing) -> `CanIf` (HW object/L-PDU mapping) -> `Can` driver -> controller.
- **Rx path**: controller -> `Can` driver interrupt/polling -> `CanIf_RxIndication` -> `PduR` -> `Com` -> RTE -> SWC.
- Confirmation: `CanIf_TxConfirmation` -> `PduR` -> `Com`.
- Transport (ISO-TP) for diagnostics and large PDUs: `CanTp` sits between `PduR` and `CanIf`.
- Network management and bus state: `ComM` (communication modes), `CanSM` (CAN state manager), `CanNm` (network management), `EcuM`/`BswM` (ECU states, rules).
- Terms: signal (in a PDU), I-PDU (PDU at Com level), L-PDU (link layer PDU = CAN frame), PDU ID mapping per layer, `Com_MainFunctionRx/Tx`.
- Security and E2E: `SecOC` (authenticated PDUs, MAC + freshness value), E2E library/profiles (CRC, counter, data ID) for safety-relevant signals.

## 4. Diagnostic stack
- `Dcm`: UDS server (session/security state, service dispatch, response timing P2/P2*). `Dem`: diagnostic event manager (debouncing, event status, DTC storage, freeze frames/extended data, operation cycles). `Det`: development error tracer (`Det_ReportError(ModuleId, InstanceId, ApiId, ErrorId)`), used during integration. `FiM`: function inhibition manager.
- Flow for a read request: tester -> `CanTp` -> `PduR` -> `Dcm`; `Dcm` calls data callbacks (e.g. `Dcm_...`-configured DID read functions/ports) and `Dem` for DTC services.
- Software reports a fault with `Dem_SetEventStatus(EventId, EventStatus)` (or via RTE port); `Dem` decides about DTC status bits.
- UDS service content lives in `can-j1939-uds.md`.

## 5. Memory, mode and safety modules
- Memory: `NvM` (block management: RAM mirror, redundant blocks, CRC) -> `MemIf` -> `Fee` (flash EEPROM emulation) or `Ea` (external EEPROM) -> `Fls`/`Eep` driver. Typical calls: `NvM_ReadBlock`, `NvM_WriteBlock`, `NvM_ReadAll` at startup, `NvM_WriteAll` at shutdown.
- Mode and lifecycle: `EcuM` (startup, run, sleep, shutdown phases), `BswM` (rule-based mode arbitration), `ComM` (communication mode per channel).
- Safety/supervision: `WdgM` (alive, deadline and logical supervision of checkpoints) -> `WdgIf` -> `Wdg`; OS timing/memory protection; E2E protection; SafetyWatchdog patterns for ASIL contexts.
- Crypto: `Csm` -> `CryIf` -> crypto driver (software or HSM).

## 6. RTE and software components
- **Ports**: Sender-Receiver (data, queued or unqueued) and Client-Server (operations); also Mode-Switch and NV-data ports. A port interface defines data elements or operations; ports are `P` (provide) or `R` (require).
- **Runnable entities** are the C functions of a SWC; the RTE invokes them due to **RTE events**: `TimingEvent`, `DataReceivedEvent`, `OperationInvokedEvent`, `ModeSwitchEvent`, `InitEvent`.
- Data access: implicit (copy at start/end of runnable, consistent snapshot) vs explicit (`Rte_Read_...` / `Rte_Write_...` direct). Client-server: `Rte_Call_...`. Exclusive areas protect shared data (`Rte_Enter_...` / `Rte_Exit_...`).
- Intra-ECU communication is resolved inside the RTE; inter-ECU goes through Com. The SWC code stays identical either way: that is the point of the RTE.
- Runnables are mapped to OS tasks; mapping and ordering determine latency and preemption, so scheduling analysis stays a human job.

## 7. Methodology and configuration flow
1. Describe SWCs, port interfaces, data types (ARXML).
2. Compose the system, map SWCs to ECUs, define signals and the communication matrix (DBC/ARXML, FIBEX).
3. Extract the ECU description.
4. Configure BSW (OS, Com, PduR, CanIf, Dcm, Dem, NvM, EcuM...) in a configuration tool (vendor tools such as Vector DaVinci, EB tresos, ETAS ISOLAR exist).
5. Generate RTE and BSW configuration code; integrate MCAL; build and flash.
6. Test: unit, integration, HIL; diagnostics checked with a tester and CANoe/CAPL.

## 8. Coding conventions
- Module API naming: `<Module>_<Function>`, e.g. `CanIf_Transmit`. Header/source: `Module.h` / `Module.c`; config in `Module_Cfg.h`, `Module_PBcfg.c`.
- Return type `Std_ReturnType` with `E_OK` / `E_NOT_OK` (plus module-specific values). Platform types in `Platform_Types.h` (`uint8`, `uint16`, `uint32`, `boolean`), common includes `Std_Types.h`, `Compiler.h`, `MemMap.h`.
- Lifecycle: `Module_Init(const Module_ConfigType*)`, `Module_DeInit`, `Module_MainFunction`, `Module_GetVersionInfo`.
- Development error detection through `Det` guarded by `<MODULE>_DEV_ERROR_DETECT`.
- MISRA C is expected in series code: see `embedded-c-cpp.md`.

## 9. Classic vs Adaptive
| | Classic | Adaptive |
|---|---|---|
| Language | C | C++14 or later |
| Config | static, offline | dynamic, deployment manifests |
| OS | OSEK-derived | POSIX-based (PSE51 profile) |
| Communication | signal/PDU based (CAN, LIN, FlexRay, Ethernet) | service-oriented (SOME/IP, DDS) via `ara::com` |
| Typical use | ECUs with hard real-time and safety loops | high-performance compute, ADAS, OTA-updatable services |
They coexist in one vehicle; gateways translate signals to services.

## 10. Pitfalls and quiz seeds
Pitfalls: confusing signal, I-PDU and L-PDU; assuming `Com` sends on every `Com_SendSignal` (depends on transmission mode); forgetting `MainFunction` periods must match configured values; treating `Det` as production error handling; mixing up `Dem` events with DTCs; assuming RTE implicit access sees updates mid-runnable.

Quiz seeds:
- Which module sits between `PduR` and `CanIf` for multi-frame diagnostics? *(CanTp.)*
- What triggers an RTE runnable? *(An RTE event: timing, data received, operation invoked, mode switch, init.)*
- Where does a software fault become a DTC? *(SWC reports an event to Dem; Dem debounces, sets status bits and stores the DTC.)*
- What does `WdgM` supervise that a plain watchdog cannot? *(Alive, deadline and logical sequence of checkpoints.)*
- Why is the RTE generated rather than handwritten? *(Port and mapping configuration determine the code; it keeps SWCs location-independent.)*
