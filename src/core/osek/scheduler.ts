/**
 * OSEK/VDX OS 2.2.3 Deterministic Scheduler & Priority Ceiling Protocol Engine
 * Pure state machine implementation with zero external dependencies.
 */

import type {
  TaskConfig,
  ResourceConfig,
  TaskRuntimeState,
  StatusType,
  SchedulerStepRecord
} from './types.ts';

export class OsekScheduler {
  private tasks: Map<string, TaskRuntimeState> = new Map();
  private resources: Map<string, ResourceConfig> = new Map();
  private runningTaskName: string | null = null;
  private tickCounter: number = 0;
  private history: SchedulerStepRecord[] = [];
  public enablePCP: boolean = true; // Toggle for demonstrating Priority Inversion in lessons

  constructor() {}

  /**
   * Statically registers a task in the OSEK OS model (equivalent to OIL declaration).
   */
  public declareTask(config: TaskConfig): void {
    if (this.tasks.has(config.name)) {
      throw new Error(`Task '${config.name}' already declared.`);
    }

    const state: TaskRuntimeState = {
      name: config.name,
      config: {
        activationLimit: 1,
        autostart: false,
        resources: [],
        events: [],
        stackSize: 512,
        ...config
      },
      state: config.autostart ? 'READY' : 'SUSPENDED',
      currentPriority: config.basePriority,
      activationCount: config.autostart ? 1 : 0,
      waitingEvents: 0,
      setEvents: 0,
      heldResources: [],
      executionRemaining: 0
    };

    this.tasks.set(config.name, state);
  }

  /**
   * Registers a resource and calculates its ceiling priority statically from assigned tasks.
   */
  public declareResource(name: string): void {
    let maxPriority = 0;
    for (const task of this.tasks.values()) {
      if (task.config.resources?.includes(name)) {
        if (task.config.basePriority > maxPriority) {
          maxPriority = task.config.basePriority;
        }
      }
    }

    this.resources.set(name, {
      name,
      ceilingPriority: maxPriority
    });
  }

  /**
   * Recalculates ceiling priorities for all declared resources.
   */
  public autoCalculateResourceCeilings(): void {
    for (const resName of this.resources.keys()) {
      let maxPriority = 0;
      for (const task of this.tasks.values()) {
        if (task.config.resources?.includes(resName)) {
          if (task.config.basePriority > maxPriority) {
            maxPriority = task.config.basePriority;
          }
        }
      }
      const res = this.resources.get(resName)!;
      res.ceilingPriority = maxPriority;
    }
  }

  /**
   * Starts the OS in the specified application mode. Dispatches the highest-priority autostart task.
   */
  public startOS(): StatusType {
    this.autoCalculateResourceCeilings();
    this.reschedule();
    return 'E_OK';
  }

  /**
   * OSEK OS API: ActivateTask(TaskType TaskID)
   */
  public activateTask(name: string, workloadTicks: number = 1): StatusType {
    const task = this.tasks.get(name);
    if (!task) return 'E_OS_ID';

    const limit = task.config.activationLimit || 1;
    if (task.state !== 'SUSPENDED' && task.activationCount >= limit) {
      return 'E_OS_LIMIT';
    }

    task.activationCount++;
    task.executionRemaining += workloadTicks;

    if (task.state === 'SUSPENDED') {
      task.state = 'READY';
      task.currentPriority = task.config.basePriority;
    }

    this.reschedule();
    return 'E_OK';
  }

  /**
   * OSEK OS API: TerminateTask()
   */
  public terminateTask(): StatusType {
    if (!this.runningTaskName) return 'E_OS_CALLEVEL';

    const current = this.tasks.get(this.runningTaskName)!;
    if (current.heldResources.length > 0) {
      return 'E_OS_RESOURCE'; // Must not terminate while holding a resource
    }

    current.activationCount--;
    if (current.activationCount > 0) {
      current.state = 'READY';
      current.currentPriority = current.config.basePriority;
    } else {
      current.state = 'SUSPENDED';
      current.currentPriority = current.config.basePriority;
      current.executionRemaining = 0;
    }

    this.runningTaskName = null;
    this.reschedule();
    return 'E_OK';
  }

  /**
   * OSEK OS API: ChainTask(TaskType TaskID)
   */
  public chainTask(nextTaskName: string): StatusType {
    if (!this.runningTaskName) return 'E_OS_CALLEVEL';

    const current = this.tasks.get(this.runningTaskName)!;
    if (current.heldResources.length > 0) return 'E_OS_RESOURCE';

    const nextTask = this.tasks.get(nextTaskName);
    if (!nextTask) return 'E_OS_ID';

    // Terminate current
    current.activationCount--;
    current.state = current.activationCount > 0 ? 'READY' : 'SUSPENDED';
    this.runningTaskName = null;

    // Activate next
    nextTask.activationCount++;
    nextTask.state = 'READY';
    nextTask.currentPriority = nextTask.config.basePriority;

    this.reschedule();
    return 'E_OK';
  }

  /**
   * OSEK OS API: Schedule()
   * Yields to higher or equal priority tasks if current task is non-preemptive or holds resources.
   */
  public schedule(): StatusType {
    if (!this.runningTaskName) return 'E_OS_CALLEVEL';
    const current = this.tasks.get(this.runningTaskName)!;
    if (current.heldResources.length > 0) return 'E_OS_RESOURCE';

    this.reschedule();
    return 'E_OK';
  }

  /**
   * OSEK OS API: GetResource(ResourceType ResID)
   * Implements Immediate Priority Ceiling Protocol (PCP).
   */
  public getResource(resName: string): StatusType {
    if (!this.runningTaskName) return 'E_OS_CALLEVEL';

    const task = this.tasks.get(this.runningTaskName)!;
    const resource = this.resources.get(resName);
    if (!resource) return 'E_OS_ID';

    // Verify task is declared to access this resource in OIL
    if (!task.config.resources?.includes(resName)) {
      return 'E_OS_ACCESS';
    }

    // Check if resource is already held by another task (mutual exclusion)
    for (const otherTask of this.tasks.values()) {
      if (otherTask.heldResources.includes(resName)) {
        return 'E_OS_ACCESS'; // Already occupied
      }
    }

    task.heldResources.push(resName);

    // Apply Immediate Priority Ceiling Protocol
    if (this.enablePCP) {
      if (resource.ceilingPriority > task.currentPriority) {
        task.currentPriority = resource.ceilingPriority;
      }
    }

    return 'E_OK';
  }

  /**
   * OSEK OS API: ReleaseResource(ResourceType ResID)
   * Must follow strict LIFO ordering. Restores task priority.
   */
  public releaseResource(resName: string): StatusType {
    if (!this.runningTaskName) return 'E_OS_CALLEVEL';

    const task = this.tasks.get(this.runningTaskName)!;
    if (task.heldResources.length === 0) return 'E_OS_NOFUNC';

    // Strict LIFO nesting verification
    const topResource = task.heldResources[task.heldResources.length - 1];
    if (topResource !== resName) {
      return 'E_OS_RESOURCE'; // Nesting violation
    }

    task.heldResources.pop();

    // Recalculate dynamic priority
    if (this.enablePCP) {
      let highestRemainingCeiling = task.config.basePriority;
      for (const held of task.heldResources) {
        const ceiling = this.resources.get(held)?.ceilingPriority || task.config.basePriority;
        if (ceiling > highestRemainingCeiling) {
          highestRemainingCeiling = ceiling;
        }
      }
      task.currentPriority = highestRemainingCeiling;
    }

    this.reschedule();
    return 'E_OK';
  }

  /**
   * OSEK OS API: SetEvent(TaskType TaskID, EventMaskType Mask)
   */
  public setEvent(taskName: string, eventMask: number): StatusType {
    const task = this.tasks.get(taskName);
    if (!task) return 'E_OS_ID';
    if (task.config.type !== 'EXTENDED') return 'E_OS_ACCESS';

    task.setEvents |= eventMask;

    if (task.state === 'WAITING' && (task.setEvents & task.waitingEvents) !== 0) {
      task.state = 'READY';
      task.waitingEvents = 0;
      this.reschedule();
    }

    return 'E_OK';
  }

  /**
   * OSEK OS API: WaitEvent(EventMaskType Mask)
   */
  public waitEvent(eventMask: number): StatusType {
    if (!this.runningTaskName) return 'E_OS_CALLEVEL';

    const task = this.tasks.get(this.runningTaskName)!;
    if (task.config.type !== 'EXTENDED') return 'E_OS_ACCESS';
    if (task.heldResources.length > 0) return 'E_OS_RESOURCE'; // Cannot wait while holding resource

    if ((task.setEvents & eventMask) === 0) {
      task.state = 'WAITING';
      task.waitingEvents = eventMask;
      this.runningTaskName = null;
      this.reschedule();
    }

    return 'E_OK';
  }

  /**
   * OSEK OS API: ClearEvent(EventMaskType Mask)
   */
  public clearEvent(eventMask: number): StatusType {
    if (!this.runningTaskName) return 'E_OS_CALLEVEL';
    const task = this.tasks.get(this.runningTaskName)!;
    if (task.config.type !== 'EXTENDED') return 'E_OS_ACCESS';

    task.setEvents &= ~eventMask;
    return 'E_OK';
  }

  /**
   * Core OSEK scheduling dispatcher: Selects the highest priority READY task.
   */
  private reschedule(): void {
    let candidateName: string | null = null;
    let candidatePriority = -1;

    // Check if current running task is non-preemptive and still active
    if (this.runningTaskName) {
      const current = this.tasks.get(this.runningTaskName);
      if (current && current.state === 'RUNNING' && current.config.schedule === 'NON') {
        return; // Cannot be preempted
      }
    }

    // Find highest priority READY or RUNNING task
    for (const [name, task] of this.tasks.entries()) {
      if (task.state === 'READY' || task.state === 'RUNNING') {
        if (task.currentPriority > candidatePriority) {
          candidatePriority = task.currentPriority;
          candidateName = name;
        }
      }
    }

    if (candidateName && candidateName !== this.runningTaskName) {
      // Preemption: demote current running task to READY
      if (this.runningTaskName) {
        const current = this.tasks.get(this.runningTaskName);
        if (current && current.state === 'RUNNING') {
          current.state = 'READY';
        }
      }

      const next = this.tasks.get(candidateName)!;
      next.state = 'RUNNING';
      this.runningTaskName = candidateName;
    }
  }

  /**
   * Advances the simulation by 1 tick, executing the running task workload.
   */
  public stepTick(): SchedulerStepRecord {
    this.tickCounter++;
    const stepEvents: string[] = [];

    if (this.runningTaskName) {
      const task = this.tasks.get(this.runningTaskName)!;
      task.executionRemaining--;
      stepEvents.push(`Task '${task.name}' executed 1 tick. Remaining: ${task.executionRemaining}`);

      if (task.executionRemaining <= 0) {
        stepEvents.push(`Task '${task.name}' finished workload and called TerminateTask()`);
        this.terminateTask();
      }
    } else {
      stepEvents.push('Idle: CPU has no ready tasks.');
    }

    const snapshot: Record<string, { state: any; priority: number; heldResources: string[] }> = {};
    for (const [name, t] of this.tasks.entries()) {
      snapshot[name] = {
        state: t.state,
        priority: t.currentPriority,
        heldResources: [...t.heldResources]
      };
    }

    const record: SchedulerStepRecord = {
      tick: this.tickCounter,
      runningTask: this.runningTaskName,
      activePriority: this.runningTaskName ? this.tasks.get(this.runningTaskName)!.currentPriority : 0,
      events: stepEvents,
      taskStates: snapshot
    };

    this.history.push(record);
    return record;
  }

  public getRunningTask(): string | null {
    return this.runningTaskName;
  }

  public getTaskState(name: string): TaskRuntimeState | undefined {
    return this.tasks.get(name);
  }

  public getHistory(): SchedulerStepRecord[] {
    return this.history;
  }
}
