/**
 * OSEK/VDX 2.2.3 and AUTOSAR OS Task Scheduler Types
 * Core Domain Model for Deterministic Real-Time Operating System Simulator
 */

export type TaskType = 'BASIC' | 'EXTENDED';
export type TaskSchedule = 'FULL' | 'NON';
export type TaskState = 'SUSPENDED' | 'READY' | 'RUNNING' | 'WAITING';

export type StatusType =
  | 'E_OK'
  | 'E_OS_ACCESS'
  | 'E_OS_CALLEVEL'
  | 'E_OS_ID'
  | 'E_OS_LIMIT'
  | 'E_OS_NOFUNC'
  | 'E_OS_RESOURCE'
  | 'E_OS_STATE'
  | 'E_OS_VALUE'
  | 'E_OS_MISSINGEND';

export interface TaskConfig {
  name: string;
  type: TaskType;
  schedule: TaskSchedule;
  basePriority: number; // Higher number = higher priority
  activationLimit?: number; // BCC1/ECC1 = 1, BCC2/ECC2 > 1
  autostart?: boolean;
  resources?: string[];
  events?: string[];
  stackSize?: number;
}

export interface ResourceConfig {
  name: string;
  ceilingPriority: number; // Calculated: max priority of all tasks using this resource
}

export interface TaskRuntimeState {
  name: string;
  config: TaskConfig;
  state: TaskState;
  currentPriority: number;
  activationCount: number;
  waitingEvents: number; // Bitmask of events task is waiting for
  setEvents: number;     // Bitmask of events currently set on this task
  heldResources: string[]; // LIFO stack of currently acquired resources
  executionRemaining: number; // Ticks remaining in simulated workload
}

export interface SchedulerStepRecord {
  tick: number;
  runningTask: string | null;
  activePriority: number;
  events: string[];
  taskStates: Record<string, { state: TaskState; priority: number; heldResources: string[] }>;
}
