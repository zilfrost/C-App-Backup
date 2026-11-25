'use client';

import { useState } from 'react';
import type { TaskState } from '../../core/osek/types.ts';

export type OsekTaskState = TaskState;

export interface OsekGanttTask {
  id: string;
  name: string;
  priority: number;
  state: OsekTaskState;
  activeTicks: number[];
  /** Optional per-tick state history; falls back to activeTicks / SUSPENDED */
  tickStates?: Record<number, OsekTaskState>;
  /** Ticks during which this task holds an OSEK resource (PCP active) */
  resourceTicks?: number[];
}

interface OsekGanttProps {
  tasks: OsekGanttTask[];
  currentTick: number;
  totalTicks: number;
}

const STATE_FILL: Record<OsekTaskState, string> = {
  RUNNING: '#06b6d4',
  READY: '#eab308',
  SUSPENDED: '#1f2937',
  WAITING: '#a855f7',
};

const STATE_TEXT: Record<OsekTaskState, string> = {
  RUNNING: 'text-cyan-400',
  READY: 'text-yellow-400',
  SUSPENDED: 'text-gray-400',
  WAITING: 'text-purple-400',
};

export function OsekGantt({ tasks, currentTick, totalTicks }: OsekGanttProps) {
  const [selectedCell, setSelectedCell] = useState<{
    taskName: string;
    priority: number;
    tick: number;
    state: OsekTaskState;
    holdsResource: boolean;
  } | null>(null);

  const safeTotalTicks = Math.max(totalTicks, 1);
  const labelWidth = 140;
  const cellWidth = 26;
  const rowHeight = 32;
  const topPad = 24;
  const bottomPad = 28;
  const svgWidth = labelWidth + safeTotalTicks * cellWidth + 16;
  const svgHeight = topPad + tasks.length * rowHeight + bottomPad;

  function resolveTickState(task: OsekGanttTask, tick: number): OsekTaskState {
    if (task.tickStates && task.tickStates[tick]) {
      return task.tickStates[tick];
    }
    if (task.activeTicks.includes(tick)) {
      return 'RUNNING';
    }
    if (tick === currentTick) {
      return task.state;
    }
    return 'SUSPENDED';
  }

  return (
    <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-4 font-mono">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-widest text-gray-400">
          OSEK Task Execution Timeline (SVG Gantt)
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1.5 text-cyan-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" /> RUNNING
          </span>
          <span className="flex items-center gap-1.5 text-yellow-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-yellow-500" /> READY
          </span>
          <span className="flex items-center gap-1.5 text-purple-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-purple-500" /> WAITING
          </span>
          <span className="flex items-center gap-1.5 text-gray-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-gray-800 border border-gray-600" /> SUSPENDED
          </span>
          <span className="flex items-center gap-1.5 text-amber-400">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> RESOURCE HELD
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded border border-white/5 bg-[#0d1117] p-2">
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="select-none"
        >
          {/* Current tick vertical marker */}
          <line
            x1={labelWidth + currentTick * cellWidth + cellWidth / 2}
            y1={topPad - 8}
            x2={labelWidth + currentTick * cellWidth + cellWidth / 2}
            y2={topPad + tasks.length * rowHeight}
            stroke="#f59e0b"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />

          {tasks.map((task, rowIdx) => {
            const y = topPad + rowIdx * rowHeight;
            return (
              <g key={task.id}>
                {/* Task label */}
                <text
                  x={8}
                  y={y + rowHeight / 2 + 4}
                  fill="#e6edf3"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {task.name} (P{task.priority})
                </text>

                {/* Tick cells */}
                {Array.from({ length: safeTotalTicks }).map((_, tick) => {
                  const x = labelWidth + tick * cellWidth;
                  const tickState = resolveTickState(task, tick);
                  const holdsResource = task.resourceTicks?.includes(tick) ?? false;
                  const isCurrent = tick === currentTick;

                  return (
                    <g
                      key={tick}
                      className="cursor-pointer"
                      onClick={() =>
                        setSelectedCell({
                          taskName: task.name,
                          priority: task.priority,
                          tick,
                          state: tickState,
                          holdsResource,
                        })
                      }
                    >
                      <rect
                        x={x + 1}
                        y={y + 4}
                        width={cellWidth - 2}
                        height={rowHeight - 10}
                        rx={3}
                        fill={STATE_FILL[tickState]}
                        fillOpacity={tickState === 'SUSPENDED' ? 0.55 : 0.85}
                        stroke={isCurrent ? '#f59e0b' : '#30363d'}
                        strokeWidth={isCurrent ? 1.5 : 0.75}
                      />
                      {holdsResource && (
                        <rect
                          x={x + 3}
                          y={y + rowHeight - 10}
                          width={cellWidth - 6}
                          height={4}
                          rx={1}
                          fill="#f59e0b"
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Bottom tick axis */}
          {Array.from({ length: safeTotalTicks }).map((_, tick) => {
            const x = labelWidth + tick * cellWidth + cellWidth / 2;
            const y = topPad + tasks.length * rowHeight + 16;
            return (
              <text
                key={tick}
                x={x}
                y={y}
                textAnchor="middle"
                fill={tick === currentTick ? '#f59e0b' : '#8b949e'}
                fontSize="10"
                fontFamily="monospace"
              >
                {tick}
              </text>
            );
          })}
        </svg>
      </div>

      {selectedCell && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-white/10 bg-[#0d1117] px-3 py-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-gray-400">
              Tick <strong className="text-amber-400">#{selectedCell.tick}</strong>
            </span>
            <span className="text-gray-200">
              {selectedCell.taskName} (P{selectedCell.priority})
            </span>
            <span className={`font-bold ${STATE_TEXT[selectedCell.state]}`}>
              {selectedCell.state}
            </span>
            {selectedCell.holdsResource && (
              <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                PCP RESOURCE HELD
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSelectedCell(null)}
            className="text-gray-500 hover:text-gray-300"
          >
            [close]
          </button>
        </div>
      )}
    </div>
  );
}
