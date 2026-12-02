---
id: osek-tasks-pcp-01
module: rtos-osek-trampoline
title: "OSEK/VDX Task States, OIL Configuration & Priority Ceiling Protocol"
level: intermediate
prereqs:
  - mcu-nvic-dma-01
tags: [osek, trampoline, oil, pcp, rtos]
est_minutes: 30
sources:
  - "OSEK/VDX OS Specification 2.2.3 (Sections 4, 8, 13)"
  - "Trampoline OS OIL Language Reference (goil)"
simulator: osek-scheduler
quiz_ids:
  - osek-tasks-pcp-01-q01
  - osek-tasks-pcp-01-q02
  - osek-tasks-pcp-01-q03
exercise:
  language: oil
  spec: |
    Write an OSEK OIL snippet declaring:
    1. A `RESOURCE` named `RES_CAN_TX`.
    2. A Basic Task `Task_CanTx` (`PRIORITY = 2`, `SCHEDULE = FULL`, `ACTIVATION = 1`, `AUTOSTART = FALSE`) that accesses `RES_CAN_TX`.
    3. A high-priority Basic Task `Task_Control` (`PRIORITY = 5`, `SCHEDULE = FULL`, `ACTIVATION = 1`, `AUTOSTART = TRUE`) that also accesses `RES_CAN_TX`.
  starter_code: |
    CPU stm32f407_ecu {
      /* TODO: Declare RESOURCE RES_CAN_TX, Task_CanTx, and Task_Control */
    };
  hints:
    - "HINT 1 (Resource): RESOURCE RES_CAN_TX { RESOURCEPROPERTY = STANDARD; };"
    - "HINT 2 (Task): Inside TASK, specify PRIORITY, SCHEDULE, ACTIVATION, AUTOSTART, and RESOURCE = RES_CAN_TX;."
  solution: |
    CPU stm32f407_ecu {
      RESOURCE RES_CAN_TX {
        RESOURCEPROPERTY = STANDARD;
      };

      TASK Task_CanTx {
        PRIORITY = 2;
        SCHEDULE = FULL;
        ACTIVATION = 1;
        AUTOSTART = FALSE;
        RESOURCE = RES_CAN_TX;
      };

      TASK Task_Control {
        PRIORITY = 5;
        SCHEDULE = FULL;
        ACTIVATION = 1;
        AUTOSTART = TRUE { APPMODE = OSDEFAULTAPPMODE; };
        RESOURCE = RES_CAN_TX;
      };
    };
---

# OSEK/VDX Task States, OIL Configuration & Priority Ceiling Protocol

Unlike FreeRTOS or Zephyr, **OSEK/VDX 2.2.3** and **Trampoline OS** are **100% statically configured** via an `.oil` (OSEK Implementation Language) file compiled by `goil`. There is no `xTaskCreate()`, no dynamic heap, and no `vTaskDelay()`.

## 1. Basic vs Extended Tasks

- **Basic Task:** 3 states — `SUSPENDED`, `READY`, `RUNNING`. Cannot call `WaitEvent()`. Ends with `TerminateTask()` or `ChainTask()`.
- **Extended Task:** 4 states — adds `WAITING`. Can call `WaitEvent(mask)` and be unblocked by `SetEvent(task, mask)`.

## 2. Immediate Priority Ceiling Protocol (PCP)

To prevent **unbounded priority inversion** and **deadlocks** without runtime blocking queues:
1. At compile time (`goil`), every `RESOURCE` is assigned a **ceiling priority** equal to the **maximum priority of all tasks (and ISR2s) that declare access to it**.
2. When a task calls `GetResource(RES_X)`, its running priority is **immediately raised** to `ceiling(RES_X)`.
3. No other task that accesses `RES_X` can preempt while `RES_X` is held; `ReleaseResource(RES_X)` restores the original priority in strict **LIFO** order.

## 3. OSEK Pitfalls

1. **Calling `TerminateTask()` while still holding a resource** triggers `E_OS_RESOURCE` (or undefined behavior in Standard Status).
2. **Non-preemptive task (`SCHEDULE = NON`)**: Higher-priority tasks activated while a `NON` task is `RUNNING` stay `READY` until `Schedule()` or `TerminateTask()`.
