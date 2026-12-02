'use client';

import { useState, useCallback, useRef } from 'react';
import { OsekScheduler } from '../../../core/osek/scheduler.ts';
import type { TaskRuntimeState, SchedulerStepRecord } from '../../../core/osek/types.ts';
import { ConsoleLog } from '../../../components/domain/ConsoleLog.tsx';
import type { LogEntry } from '../../../components/domain/ConsoleLog.tsx';

// ─── Scenario constants ────────────────────────────────────────────────────────
const TASK_NAMES = ['TaskHigh', 'TaskMed', 'TaskLow'] as const;
const RES_NAME = 'ResShared';

type TaskName = typeof TASK_NAMES[number];

interface OsekSnapshot {
  running: string | null;
  tasks: Map<string, {
    state: string;
    priority: number;
    heldResources: string[];
    executionRemaining: number;
  }>;
  tick: number;
}

function buildScheduler(): OsekScheduler {
  const s = new OsekScheduler();
  s.declareTask({ name: 'TaskHigh', type: 'BASIC', schedule: 'FULL', basePriority: 3, resources: [RES_NAME] });
  s.declareTask({ name: 'TaskMed',  type: 'BASIC', schedule: 'FULL', basePriority: 2, resources: [RES_NAME] });
  s.declareTask({ name: 'TaskLow',  type: 'BASIC', schedule: 'FULL', basePriority: 1, resources: [RES_NAME] });
  s.declareResource(RES_NAME);
  s.startOS();
  return s;
}

function snapshotScheduler(s: OsekScheduler, tick: number): OsekSnapshot {
  const tasks = new Map<string, {
    state: string;
    priority: number;
    heldResources: string[];
    executionRemaining: number;
  }>();
  for (const name of TASK_NAMES) {
    const t = s.getTaskState(name);
    if (t) {
      tasks.set(name, {
        state: t.state,
        priority: t.currentPriority,
        heldResources: [...t.heldResources],
        executionRemaining: t.executionRemaining,
      });
    }
  }
  return { running: s.getRunningTask(), tasks, tick };
}

const STATE_COLORS: Record<string, string> = {
  RUNNING:   'bg-cyan-500/20 text-cyan-300 border-cyan-500',
  READY:     'bg-yellow-500/20 text-yellow-300 border-yellow-500',
  SUSPENDED: 'bg-[#30363d] text-[#8b949e] border-[#30363d]',
  WAITING:   'bg-purple-500/20 text-purple-300 border-purple-500',
};

const TASK_COLORS: Record<string, string> = {
  TaskHigh: 'text-red-400',
  TaskMed:  'text-orange-400',
  TaskLow:  'text-green-400',
};

function Badge({ state }: { state: string }) {
  const cls = STATE_COLORS[state] ?? 'bg-[#30363d] text-[#8b949e] border-[#30363d]';
  return (
    <span className={`inline-block rounded border px-2 py-0.5 text-xs font-bold font-mono ${cls}`}>
      {state}
    </span>
  );
}

export default function OsekLabPage() {
  const schedulerRef = useRef<OsekScheduler | null>(null);
  const tickRef = useRef(0);

  function getScheduler(): OsekScheduler {
    if (!schedulerRef.current) {
      schedulerRef.current = buildScheduler();
    }
    return schedulerRef.current;
  }

  const [snapshot, setSnapshot] = useState<OsekSnapshot>(() =>
    snapshotScheduler(getScheduler(), 0)
  );
  const [log, setLog] = useState<LogEntry[]>([]);

  function addLog(level: LogEntry['level'], message: string) {
    setLog(prev => [...prev, { timestamp: Date.now(), level, message }]);
  }

  const refresh = useCallback((extraLogs: LogEntry[] = []) => {
    const s = getScheduler();
    const snap = snapshotScheduler(s, tickRef.current);
    setSnapshot(snap);
    if (extraLogs.length > 0) {
      setLog(prev => [...prev, ...extraLogs]);
    }
  }, []);

  const handleActivate = useCallback((taskName: TaskName) => {
    const s = getScheduler();
    const result = s.activateTask(taskName, 3); // 3 ticks of workload
    const level = result === 'E_OK' ? 'info' : 'warn';
    refresh([{ timestamp: Date.now(), level, message: `ActivateTask(${taskName}) → ${result}` }]);
  }, [refresh]);

  const handleStepTick = useCallback(() => {
    const s = getScheduler();
    tickRef.current++;
    const record: SchedulerStepRecord = s.stepTick();
    const newLogs: LogEntry[] = [
      { timestamp: Date.now(), level: 'debug', message: `─── Tick ${record.tick} ───` },
      ...record.events.map(evt => ({
        timestamp: Date.now(),
        level: 'info' as const,
        message: evt,
      })),
    ];
    if (record.runningTask) {
      const tState = s.getTaskState(record.runningTask);
      if (tState && tState.heldResources.length > 0) {
        newLogs.push({
          timestamp: Date.now(),
          level: 'warn',
          message: `PCP ceiling active: ${record.runningTask} holds [${tState.heldResources.join(', ')}], priority elevated to ${tState.currentPriority}`,
        });
      }
    }
    refresh(newLogs);
  }, [refresh]);

  const handleGetResource = useCallback(() => {
    const s = getScheduler();
    const result = s.getResource(RES_NAME);
    const level = result === 'E_OK' ? 'info' : 'warn';
    refresh([{
      timestamp: Date.now(),
      level,
      message: `GetResource(${RES_NAME}) by ${s.getRunningTask() ?? '—'} → ${result}`,
    }]);
  }, [refresh]);

  const handleReleaseResource = useCallback(() => {
    const s = getScheduler();
    const result = s.releaseResource(RES_NAME);
    const level = result === 'E_OK' ? 'info' : 'warn';
    refresh([{
      timestamp: Date.now(),
      level,
      message: `ReleaseResource(${RES_NAME}) → ${result}`,
    }]);
  }, [refresh]);

  const handleTerminate = useCallback(() => {
    const s = getScheduler();
    const running = s.getRunningTask();
    const result = s.terminateTask();
    const level = result === 'E_OK' ? 'info' : 'warn';
    refresh([{
      timestamp: Date.now(),
      level,
      message: `TerminateTask() [${running ?? '—'}] → ${result}`,
    }]);
  }, [refresh]);

  const handleReset = useCallback(() => {
    schedulerRef.current = buildScheduler();
    tickRef.current = 0;
    setLog([]);
    setSnapshot(snapshotScheduler(schedulerRef.current, 0));
  }, []);

  const runningTask = snapshot.running;
  const runningState = runningTask ? snapshot.tasks.get(runningTask) : null;
  const resourceLocked = [...snapshot.tasks.values()].some(t => t.heldResources.includes(RES_NAME));
  const resourceHolder = [...snapshot.tasks.entries()].find(([, t]) => t.heldResources.includes(RES_NAME))?.[0];

  return (
    <div className="min-h-screen bg-[#0d1117] text-[#e6edf3]">
      {/* Header */}
      <div className="border-b border-[#30363d] bg-[#161b22] px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="rounded bg-cyan-500/20 px-2 py-1 text-xs font-bold text-cyan-400">OSEK/VDX</span>
          <h1 className="text-lg font-bold">Scheduler Lab — Priority Ceiling Protocol</h1>
          <span className="ml-auto text-xs text-[#8b949e]">Tick: {snapshot.tick}</span>
        </div>
        <p className="mt-1 text-xs text-[#8b949e]">
          3-task FULL-preemptive scheduler with Immediate PCP resource ceiling.
          TaskHigh(P=3) · TaskMed(P=2) · TaskLow(P=1) · ResShared(ceil=3)
        </p>
      </div>

      <div className="flex gap-0 divide-x divide-[#30363d]" style={{ minHeight: 'calc(100vh - 85px)' }}>
        {/* Left Panel — Controls */}
        <div className="w-72 shrink-0 space-y-4 p-4">
          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8b949e]">
              Activate Task
            </h2>
            <div className="space-y-2">
              {TASK_NAMES.map(name => {
                const t = snapshot.tasks.get(name);
                const disabled = t?.state !== 'SUSPENDED';
                return (
                  <button
                    key={name}
                    onClick={() => handleActivate(name)}
                    disabled={disabled}
                    className={`w-full rounded border px-3 py-2 text-sm font-mono transition ${
                      disabled
                        ? 'cursor-not-allowed border-[#30363d] text-[#484f58]'
                        : 'border-cyan-700 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20'
                    }`}
                  >
                    ActivateTask({name})
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8b949e]">
              Scheduler Control
            </h2>
            <div className="space-y-2">
              <button
                onClick={handleStepTick}
                className="w-full rounded border border-green-700 bg-green-500/10 px-3 py-2 text-sm font-mono text-green-300 hover:bg-green-500/20"
              >
                ▶ Step Tick
              </button>
              <button
                onClick={handleTerminate}
                disabled={!runningTask}
                className={`w-full rounded border px-3 py-2 text-sm font-mono transition ${
                  !runningTask
                    ? 'cursor-not-allowed border-[#30363d] text-[#484f58]'
                    : 'border-orange-700 bg-orange-500/10 text-orange-300 hover:bg-orange-500/20'
                }`}
              >
                TerminateTask()
              </button>
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8b949e]">
              Resource: {RES_NAME}
            </h2>
            {resourceLocked && (
              <div className="mb-2 rounded border border-amber-500/50 bg-amber-500/10 px-3 py-2">
                <div className="text-xs text-amber-400">
                  🔒 Held by <span className="font-bold">{resourceHolder}</span>
                </div>
                <div className="text-xs text-amber-500/70">
                  PCP ceiling = 3 active
                </div>
              </div>
            )}
            <div className="space-y-2">
              <button
                onClick={handleGetResource}
                disabled={!runningTask || resourceLocked}
                className={`w-full rounded border px-3 py-2 text-sm font-mono transition ${
                  !runningTask || resourceLocked
                    ? 'cursor-not-allowed border-[#30363d] text-[#484f58]'
                    : 'border-amber-700 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                GetResource()
              </button>
              <button
                onClick={handleReleaseResource}
                disabled={!resourceLocked || resourceHolder !== runningTask}
                className={`w-full rounded border px-3 py-2 text-sm font-mono transition ${
                  !resourceLocked || resourceHolder !== runningTask
                    ? 'cursor-not-allowed border-[#30363d] text-[#484f58]'
                    : 'border-amber-700 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                ReleaseResource()
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleReset}
              className="w-full rounded border border-red-900 bg-red-500/5 px-3 py-2 text-xs font-mono text-red-500 hover:bg-red-500/10"
            >
              ↺ Reset Simulator
            </button>
          </div>
        </div>

        {/* Right Panel — State + Log */}
        <div className="flex flex-1 flex-col gap-4 p-4">
          {/* Running indicator */}
          <div className="rounded border border-[#30363d] bg-[#161b22] p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8b949e]">
              CPU Dispatch
            </div>
            {runningTask ? (
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 animate-pulse rounded-full bg-cyan-400" />
                <span className={`font-mono text-lg font-bold ${TASK_COLORS[runningTask]}`}>
                  {runningTask}
                </span>
                <span className="text-sm text-[#8b949e]">
                  running · priority {runningState?.priority ?? '?'} · {runningState?.executionRemaining ?? 0} ticks left
                </span>
                {runningState && runningState.heldResources.length > 0 && (
                  <span className="ml-auto rounded border border-amber-500/50 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-400">
                    🔒 PCP ceiling
                  </span>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full bg-[#30363d]" />
                <span className="font-mono text-[#8b949e]">IDLE — no task running</span>
              </div>
            )}
          </div>

          {/* Task State Table */}
          <div className="rounded border border-[#30363d] bg-[#161b22]">
            <div className="border-b border-[#30363d] px-4 py-2 text-xs font-semibold uppercase tracking-widest text-[#8b949e]">
              Task State Table
            </div>
            <table className="w-full font-mono text-sm">
              <thead>
                <tr className="border-b border-[#30363d] text-xs text-[#8b949e]">
                  <th className="px-4 py-2 text-left">Task</th>
                  <th className="px-4 py-2 text-left">State</th>
                  <th className="px-4 py-2 text-center">Base Priority</th>
                  <th className="px-4 py-2 text-center">Active Priority</th>
                  <th className="px-4 py-2 text-center">Exec Remaining</th>
                  <th className="px-4 py-2 text-left">Resources</th>
                </tr>
              </thead>
              <tbody>
                {TASK_NAMES.map((name, idx) => {
                  const t = snapshot.tasks.get(name);
                  const isRunning = snapshot.running === name;
                  const basePriority = [3, 2, 1][idx] ?? 0;
                  return (
                    <tr
                      key={name}
                      className={`border-b border-[#30363d] transition-colors ${
                        isRunning ? 'bg-cyan-500/5' : ''
                      }`}
                    >
                      <td className={`px-4 py-2 font-semibold ${TASK_COLORS[name]}`}>
                        {isRunning && <span className="mr-1">▶</span>}
                        {name}
                      </td>
                      <td className="px-4 py-2">
                        <Badge state={t?.state ?? 'SUSPENDED'} />
                      </td>
                      <td className="px-4 py-2 text-center text-[#8b949e]">{basePriority}</td>
                      <td className={`px-4 py-2 text-center font-bold ${
                        t && t.priority > basePriority ? 'text-amber-400' : 'text-[#e6edf3]'
                      }`}>
                        {t?.priority ?? basePriority}
                        {t && t.priority > basePriority && <span className="ml-1 text-xs">↑PCP</span>}
                      </td>
                      <td className="px-4 py-2 text-center text-[#8b949e]">
                        {t?.executionRemaining ?? 0}
                      </td>
                      <td className="px-4 py-2 text-xs">
                        {t && t.heldResources.length > 0
                          ? t.heldResources.map(r => (
                              <span key={r} className="rounded border border-amber-500/50 bg-amber-500/10 px-1 text-amber-400">
                                {r}
                              </span>
                            ))
                          : <span className="text-[#484f58]">—</span>
                        }
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Console Log */}
          <div className="flex flex-col gap-1">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#8b949e]">
              Scheduler Log
            </div>
            <ConsoleLog entries={log} maxHeight="260px" />
          </div>
        </div>
      </div>
    </div>
  );
}
