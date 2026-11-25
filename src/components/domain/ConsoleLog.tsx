'use client';

import { useRef, useEffect } from 'react';

export interface LogEntry {
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
}

interface ConsoleLogProps {
  entries: LogEntry[];
  maxHeight?: string;
}

const LEVEL_COLORS: Record<LogEntry['level'], string> = {
  info: 'text-[#8b949e]',
  debug: 'text-cyan-400',
  warn: 'text-yellow-400',
  error: 'text-red-400',
};

const LEVEL_BADGE: Record<LogEntry['level'], string> = {
  info: 'text-[#8b949e]',
  debug: 'text-cyan-500',
  warn: 'text-yellow-500',
  error: 'text-red-500',
};

export function ConsoleLog({ entries, maxHeight = '240px' }: ConsoleLogProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries.length]);

  return (
    <div
      className="overflow-y-auto rounded border border-[#30363d] font-mono text-xs"
      style={{ background: '#0d1117', maxHeight }}
    >
      <div className="sticky top-0 flex items-center gap-2 border-b border-[#30363d] bg-[#0d1117] px-3 py-1">
        <span className="h-2 w-2 rounded-full bg-red-500" />
        <span className="h-2 w-2 rounded-full bg-yellow-500" />
        <span className="h-2 w-2 rounded-full bg-green-500" />
        <span className="ml-2 text-[#8b949e]">console</span>
      </div>
      <div className="p-3">
        {entries.length === 0 && (
          <span className="text-[#8b949e]">— no output yet —</span>
        )}
        {entries.map((entry, idx) => {
          const ts = new Date(entry.timestamp).toISOString().slice(11, 23);
          return (
            <div key={idx} className={`flex gap-2 leading-5 ${LEVEL_COLORS[entry.level]}`}>
              <span className="shrink-0 text-[#484f58]">{ts}</span>
              <span className={`shrink-0 uppercase ${LEVEL_BADGE[entry.level]}`}>
                [{entry.level}]
              </span>
              <span className="break-all">{entry.message}</span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
