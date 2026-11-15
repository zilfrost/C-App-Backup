/**
 * Unit Test Suite: OSEK/VDX Scheduler & Immediate Priority Ceiling Protocol (PCP)
 */

import { OsekScheduler } from '../../src/core/osek/scheduler.ts';

export async function runOsekTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  function test(name: string, fn: () => void) {
    try {
      fn();
      results.push({ name, passed: true });
    } catch (e: any) {
      results.push({ name, passed: false, error: e.message || String(e) });
    }
  }

  test("Basic Task Activation and Priority Preemption", () => {
    const os = new OsekScheduler();
    os.declareTask({ name: "TaskLow", type: "BASIC", schedule: "FULL", basePriority: 1 });
    os.declareTask({ name: "TaskHigh", type: "BASIC", schedule: "FULL", basePriority: 5 });
    os.startOS();

    // Activate Low task
    let status = os.activateTask("TaskLow", 5);
    if (status !== 'E_OK' || os.getRunningTask() !== 'TaskLow') {
      throw new Error(`Expected TaskLow running, got ${os.getRunningTask()} (status ${status})`);
    }

    // Activate High task -> Should immediately preempt TaskLow
    status = os.activateTask("TaskHigh", 2);
    if (status !== 'E_OK' || os.getRunningTask() !== 'TaskHigh') {
      throw new Error(`Expected TaskHigh to preempt, got ${os.getRunningTask()}`);
    }

    // Terminate High task -> TaskLow should resume
    status = os.terminateTask();
    if (status !== 'E_OK' || os.getRunningTask() !== 'TaskLow') {
      throw new Error(`Expected TaskLow to resume after High terminates, got ${os.getRunningTask()}`);
    }
  });

  test("Non-Preemptive Task (SCHEDULE = NON) Prevents Preemption", () => {
    const os = new OsekScheduler();
    os.declareTask({ name: "TaskNonPreempt", type: "BASIC", schedule: "NON", basePriority: 2 });
    os.declareTask({ name: "TaskHigh", type: "BASIC", schedule: "FULL", basePriority: 10 });
    os.startOS();

    os.activateTask("TaskNonPreempt", 5);
    if (os.getRunningTask() !== 'TaskNonPreempt') throw new Error("TaskNonPreempt not running");

    // Activate higher priority task
    os.activateTask("TaskHigh", 2);
    // Because TaskNonPreempt is non-preemptive, it MUST continue running!
    if (os.getRunningTask() !== 'TaskNonPreempt') {
      throw new Error(`Non-preemptive task was illegally preempted by ${os.getRunningTask()}`);
    }

    // Once terminated, TaskHigh gets scheduled
    os.terminateTask();
    if (os.getRunningTask() !== 'TaskHigh') {
      throw new Error(`TaskHigh did not run after TaskNonPreempt termination, got ${os.getRunningTask()}`);
    }
  });

  test("Immediate Priority Ceiling Protocol (PCP) Prevents Priority Inversion", () => {
    const os = new OsekScheduler();
    os.declareTask({ name: "TaskLow", type: "BASIC", schedule: "FULL", basePriority: 1, resources: ["ResCritical"] });
    os.declareTask({ name: "TaskMid", type: "BASIC", schedule: "FULL", basePriority: 5 });
    os.declareTask({ name: "TaskHigh", type: "BASIC", schedule: "FULL", basePriority: 10, resources: ["ResCritical"] });
    os.declareResource("ResCritical");
    os.startOS();

    // 1. TaskLow runs and claims ResCritical
    os.activateTask("TaskLow", 10);
    const getResStatus = os.getResource("ResCritical");
    if (getResStatus !== 'E_OK') throw new Error(`GetResource failed with ${getResStatus}`);

    // Verify TaskLow is boosted to ceiling priority 10
    const lowState = os.getTaskState("TaskLow");
    if (lowState?.currentPriority !== 10) {
      throw new Error(`Expected TaskLow dynamic priority 10, got ${lowState?.currentPriority}`);
    }

    // 2. TaskMid (priority 5) activates
    os.activateTask("TaskMid", 5);
    // TaskLow is running at priority 10, so TaskMid CANNOT preempt!
    if (os.getRunningTask() !== 'TaskLow') {
      throw new Error(`Priority Inversion occurred! TaskMid preempted TaskLow holding ceiling resource.`);
    }

    // 3. TaskLow releases resource -> Priority returns to 1, TaskMid preempts immediately
    const relStatus = os.releaseResource("ResCritical");
    if (relStatus !== 'E_OK') throw new Error(`ReleaseResource failed: ${relStatus}`);
    if (os.getRunningTask() !== 'TaskMid') {
      throw new Error(`Expected TaskMid to preempt after resource release, got ${os.getRunningTask()}`);
    }
  });

  test("Strict LIFO Resource Release and Error Handling", () => {
    const os = new OsekScheduler();
    os.declareTask({ name: "TaskA", type: "BASIC", schedule: "FULL", basePriority: 2, resources: ["Res1", "Res2"] });
    os.declareResource("Res1");
    os.declareResource("Res2");
    os.startOS();

    os.activateTask("TaskA", 5);
    os.getResource("Res1");
    os.getResource("Res2");

    // Attempt out-of-order release (Releasing Res1 while Res2 is top of stack)
    const errStatus = os.releaseResource("Res1");
    if (errStatus !== 'E_OS_RESOURCE') {
      throw new Error(`Expected E_OS_RESOURCE on out-of-order release, got ${errStatus}`);
    }

    // Releasing while terminating is forbidden
    const termErr = os.terminateTask();
    if (termErr !== 'E_OS_RESOURCE') {
      throw new Error(`Expected E_OS_RESOURCE when terminating with held resources, got ${termErr}`);
    }

    // Correct LIFO release
    if (os.releaseResource("Res2") !== 'E_OK') throw new Error("Failed to release Res2");
    if (os.releaseResource("Res1") !== 'E_OK') throw new Error("Failed to release Res1");
    if (os.terminateTask() !== 'E_OK') throw new Error("Failed to terminate cleanly");
  });

  test("Extended Task WaitEvent and SetEvent Handling", () => {
    const os = new OsekScheduler();
    os.declareTask({ name: "TaskWorker", type: "EXTENDED", schedule: "FULL", basePriority: 5, events: ["EventDataReady"] });
    os.declareTask({ name: "TaskProducer", type: "BASIC", schedule: "FULL", basePriority: 2 });
    os.startOS();

    // 1. Worker runs and waits for event 0x01
    os.activateTask("TaskWorker", 5);
    const waitStatus = os.waitEvent(0x01);
    if (waitStatus !== 'E_OK') throw new Error(`WaitEvent failed: ${waitStatus}`);

    // Worker enters WAITING state, Producer runs
    const workerState = os.getTaskState("TaskWorker");
    if (workerState?.state !== 'WAITING') {
      throw new Error(`Expected Worker in WAITING state, got ${workerState?.state}`);
    }

    os.activateTask("TaskProducer", 3);
    if (os.getRunningTask() !== 'TaskProducer') {
      throw new Error(`Expected TaskProducer running while Worker waiting, got ${os.getRunningTask()}`);
    }

    // 2. Producer signals EventDataReady (0x01) -> Worker becomes READY and preempts Producer
    os.setEvent("TaskWorker", 0x01);
    if (os.getRunningTask() !== 'TaskWorker') {
      throw new Error(`Expected TaskWorker to wake up and preempt, got ${os.getRunningTask()}`);
    }
  });

  return results;
}
