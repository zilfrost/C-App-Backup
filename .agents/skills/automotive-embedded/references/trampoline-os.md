# Trampoline OS (OSEK/VDX OS + AUTOSAR OS)

## Contents
1. What it is
2. Toolchain and workflow
3. OSEK OS concepts
4. API cheat sheet
5. OIL skeleton and application code
6. AUTOSAR OS additions
7. Pitfalls
8. Exercise ladder
9. Quiz seeds

## 1. What it is
- Open-source static RTOS for small embedded systems, developed by the Real Time Systems group at LS2N (France). Its API is aligned with OSEK/VDX OS and AUTOSAR OS 4.2. Repo: github.com/TrampolineRTOS/trampoline (README lists current ports and examples; check it, the list grows).
- Ports include Cortex-M/A/R, RISC-V, PowerPC, AVR, MSP430, RH850 and a **POSIX virtual platform** (Linux/macOS). The POSIX port lets a learner run OSEK applications with no hardware: ideal for lessons and for an in-app sandbox.
- **Static**: every task, ISR, alarm, counter, resource and event is declared in an `.oil` file. The OIL compiler `goil` generates the C data structures and a build script. No runtime creation or deletion of kernel objects.
- It is an **OS only**. No AUTOSAR communication, diagnostic or memory stack. Pair it with your own or vendor BSW if a lesson needs one.

## 2. Toolchain and workflow
- `goil` is the OIL (and ARXML) compiler. Prebuilt binaries are linked from the repo README (Linux, macOS, Windows); it can also be compiled from `goil/makefile-*`.
- Typical flow (verify against the README/examples of your version):

```
goil --target=posix/linux --templates=<TRAMPOLINE_ROOT>/goil/templates/ app.oil
./make.py            # older lab material uses ./build.py
./app_exe            # POSIX port runs inside the VIPER environment; press q to quit
```
- Embedded targets use a different `--target`, taken from the example folder, e.g. `cortex-m/armv7em/stm32f407/stf32f4discovery` (spelling follows the repo path) or `avr/arduino/uno`. The first `goil` call generates `make.py`; afterwards `make.py` re-runs goil when the `.oil` file changes. `./make.py -j 1` shows the full compile line when debugging build problems. AVR flashing: set `AVRDUDE_PORT`, then `./make.py flash`.
- In the `.oil` file, `OS > BUILD > TRAMPOLINE_BASE_PATH` must point to the Trampoline root relative to the application folder: a very common first-build error.

## 3. OSEK OS concepts

**Conformance classes**

| Class | Task types | Multiple activations | Tasks per priority |
|---|---|---|---|
| BCC1 | basic only | no | one |
| BCC2 | basic only | yes | several |
| ECC1 | basic + extended | no (basic) | one |
| ECC2 | basic + extended | yes (basic) | several |

**Task model**
- Basic task states: suspended, ready, running. Extended tasks add *waiting* (blocked in `WaitEvent`).
- Fixed-priority scheduling. Per-task `SCHEDULE = FULL` (preemptable) or `NON` (non-preemptable); mixed systems are allowed. Higher number = higher priority (check the OIL `PRIORITY` convention in your port's docs/examples).
- A task ends with `TerminateTask()` or `ChainTask()`. Returning without either is an error (AUTOSAR OS reports `E_OS_MISSINGEND`).
- Basic tasks run to completion and can share a stack; extended tasks need their own stack.
- Activating a task that is not suspended returns `E_OS_LIMIT` unless the class and OIL `ACTIVATION` allow queued activations.

**Resources and priority ceiling**
- `GetResource` / `ReleaseResource` implement the immediate priority ceiling protocol: the caller runs at the resource's ceiling (highest priority of any task or ISR2 that uses it). Result: no deadlock, no unbounded priority inversion, blocking bounded by one critical section.
- Nesting must be strictly LIFO. Do not call `WaitEvent`, `TerminateTask` or `ChainTask` while holding a resource.
- `RES_SCHEDULER` is the predefined resource that locks out the scheduler. Internal resources are assigned in OIL.

**Events** (extended tasks only): `SetEvent` (from tasks and ISR2), `WaitEvent`, `ClearEvent`, `GetEvent`. An event is owned by one extended task. Always clear after waking, before waiting again.

**Counters and alarms**: an alarm is attached to a counter and expires after N counter ticks. Actions: activate a task, set an event, run an alarm callback (`ALARMCALLBACK`), or increment another counter (AUTOSAR). `SetRelAlarm(alarm, increment, cycle)`: `cycle = 0` is one-shot; `increment` must be > 0. The tick duration comes from the counter's configuration (`TICKSPERBASE`, `MINCYCLE`, ...) in the OIL/target, not from a fixed constant.

**Interrupts**
- ISR category 1: no OS services, handled outside OS control; lowest latency.
- ISR category 2: may call a restricted set of OS services (`ActivateTask`, `SetEvent`, `GetResource`...), declared with `ISR(name)`; the scheduler runs on exit.
- Critical sections: `DisableAllInterrupts` / `EnableAllInterrupts` (no nesting), `SuspendAllInterrupts` / `ResumeAllInterrupts` and `SuspendOSInterrupts` / `ResumeOSInterrupts` (nestable). Keep them short and never call OS services between a non-nestable pair.

**Hooks** (enabled in OIL): `StartupHook`, `ShutdownHook`, `ErrorHook`, `PreTaskHook`, `PostTaskHook`. `ErrorHook(StatusType)` is the first place to look for misuse (`E_OS_LIMIT`, `E_OS_ID`, `E_OS_STATE`, `E_OS_VALUE`, `E_OS_RESOURCE`, `E_OS_CALLEVEL`, `E_OS_ACCESS`, `E_OS_NOFUNC`). `STATUS = EXTENDED` turns on the extra checks.

## 4. API cheat sheet

| Area | Calls |
|---|---|
| Start/stop | `StartOS(mode)`, `ShutdownOS(err)`, `GetActiveApplicationMode` |
| Tasks | `ActivateTask`, `TerminateTask`, `ChainTask`, `Schedule`, `GetTaskID`, `GetTaskState` |
| Resources | `GetResource`, `ReleaseResource` |
| Events | `SetEvent`, `ClearEvent`, `GetEvent`, `WaitEvent` |
| Alarms | `GetAlarmBase`, `GetAlarm`, `SetRelAlarm`, `SetAbsAlarm`, `CancelAlarm` |
| Counters (AUTOSAR) | `IncrementCounter`, `GetCounterValue`, `GetElapsedValue` |
| Schedule tables (AUTOSAR) | `StartScheduleTableRel/Abs`, `StopScheduleTable`, `NextScheduleTable`, `GetScheduleTableStatus` |
| Interrupts | see section 3 |
| Definitions | `TASK(name)`, `ISR(name)`, `DeclareTask/Resource/Event/Alarm(name)`, `StatusType`, `E_OK` |

## 5. OIL skeleton and application code

Illustrative only. The `IMPLEMENTATION` block, `BUILD` attributes, toolchain names and system counter name come from the example for your target: copy that example's `.oil` (e.g. a `blink` example) instead of trusting this skeleton to build unchanged.

```
OIL_VERSION = "4.2" : "blink";

CPU blink {
  OS config {
    STATUS = EXTENDED;
    BUILD = TRUE {
      APP_NAME = "blink_exe";
      APP_SRC  = "blink.c";
      TRAMPOLINE_BASE_PATH = "../../..";   /* adjust */
      /* COMPILER, LINKER, CFLAGS, SYSTEM = PYTHON ... : copy from example */
    };
    SYSTEM_CALL = TRUE;
  };

  APPMODE std {};

  TASK blink_task {
    PRIORITY   = 1;
    AUTOSTART  = FALSE;
    ACTIVATION = 1;
    SCHEDULE   = FULL;
  };

  ALARM blink_alarm {
    COUNTER = SystemCounter;               /* name as defined by the target */
    ACTION  = ACTIVATETASK { TASK = blink_task; };
    AUTOSTART = TRUE { APPMODE = std; ALARMTIME = 100; CYCLETIME = 500; };
  };
};
```

```c
#include "tpl_os.h"

TASK(blink_task)
{
    /* toggle LED / print on the POSIX port */
    (void)TerminateTask();
}

int main(void)
{
    StartOS(std);          /* never returns */
    return 0;
}
```
Interrupt sources for ISRs are port-specific OIL attributes: look at the `readButton_isr` or `timer` example for the target before writing one.

## 6. AUTOSAR OS additions (check what your Trampoline version implements)
- Scalability classes SC1-SC4: SC1 = OSEK-like, SC2 adds timing protection, SC3 adds memory protection, SC4 adds both.
- **Schedule tables**: static time-triggered sequences of expiry points that activate tasks / set events; can be synchronised to a global time.
- **OS-Applications**: groups of OS objects with access rights, trusted/non-trusted code, memory protection (MPU), `CheckTaskMemoryAccess`, trusted functions.
- Protection hook `ProtectionHook` for memory, timing and service-protection violations; extra error codes (`E_OS_PROTECTION_*`, `E_OS_ILLEGAL_ADDRESS`, `E_OS_STACKFAULT`, `E_OS_SERVICEID`).
- Multi-core: `GetCoreID`, `StartCore`, spinlocks, IOC (inter-OS-application communication). The repo has `blink_2c` examples (and an ARXML-configured variant) for a dual-core target.
- goil accepts ARXML as well as OIL for configuration, and can emit ORTI files for debugger awareness (see the `blink_1c_withOrti` example).

## 7. Pitfalls
- FreeRTOS thinking: looking for task creation or delay calls. In OSEK a periodic task is *alarm activates task*, not *task loops with delay*.
- Forgetting `TerminateTask`, or calling a blocking call from a basic task (only extended tasks can wait).
- Holding a resource across `WaitEvent`, or releasing resources out of order.
- Calling non-ISR2-safe services from an ISR, or any OS service from an ISR1.
- Mismatched `ACTIVATION` count, producing `E_OS_LIMIT` under load.
- Same priority for tasks in a BCC1/ECC1 system.
- Stack sizing: per-task/ISR `STACKSIZE` in OIL must cover the worst case plus the context frame.
- Wrong `TRAMPOLINE_BASE_PATH`, or editing generated files instead of the `.oil`.

## 8. Exercise ladder
1. Blink with alarm + task on the POSIX port.
2. Two tasks with different priorities activated by the same alarm: observe preemption order.
3. `ChainTask` state machine.
4. Show priority inversion with a shared variable guarded by a lock-out, then fix it with a resource and explain the ceiling.
5. Producer/consumer with an extended task and events.
6. ISR2 (or simulated trigger) that sets an event; measure activation latency.
7. `ErrorHook` capturing `E_OS_LIMIT` from a deliberate double activation.
8. Schedule table driving a 3-task pattern (AUTOSAR OS).
9. Dual-core blink (target permitting); OS-Application memory protection (advanced).

## 9. Quiz seeds
- Why can a BCC1 system not queue two activations of the same task? *(No multiple activations in BCC1; second `ActivateTask` returns `E_OS_LIMIT`.)*
- What is the ceiling priority of a resource used by tasks at priorities 2 and 5 and an ISR2? *(At least the highest user, including the ISR2 level.)*
- Which task type can call `WaitEvent`? *(Extended only.)*
- Difference between ISR1 and ISR2? *(ISR2 may call OS services and triggers rescheduling on exit; ISR1 may not.)*
- Why is `SetRelAlarm(a, 0, 100)` invalid? *(Increment must be > 0: `E_OS_VALUE`.)*
