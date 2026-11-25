'use client';

interface LabelDef {
  start: number;
  end: number;
  label: string;
  color: string;
}

interface BitFieldProps {
  bits: boolean[];
  stuffedIndices?: number[];
  labels?: LabelDef[];
}

export function BitField({ bits, stuffedIndices = [], labels = [] }: BitFieldProps) {
  const stuffedSet = new Set(stuffedIndices);

  return (
    <div className="overflow-x-auto rounded border border-[#30363d] bg-[#0d1117] p-3">
      {/* Bit squares */}
      <div className="flex flex-wrap gap-[2px]">
        {bits.map((bit, idx) => {
          const isStuffed = stuffedSet.has(idx);
          let bg = bit ? 'bg-cyan-500' : 'bg-[#30363d]';
          let textColor = bit ? 'text-[#0d1117]' : 'text-[#8b949e]';
          if (isStuffed) {
            bg = 'bg-amber-500';
            textColor = 'text-[#0d1117]';
          }
          return (
            <div
              key={idx}
              title={`Bit ${idx}: ${bit ? '1' : '0'}${isStuffed ? ' (stuff)' : ''}`}
              className={`flex h-5 w-5 items-center justify-center rounded-sm text-[9px] font-bold font-mono ${bg} ${textColor}`}
            >
              {bit ? '1' : '0'}
            </div>
          );
        })}
      </div>

      {/* Labels */}
      {labels.length > 0 && (
        <div className="mt-2 space-y-1">
          {labels.map((lbl, i) => {
            const count = lbl.end - lbl.start + 1;
            const widthPx = count * 22; // 20px cell + 2px gap
            const leftPx = lbl.start * 22;
            return (
              <div key={i} className="relative h-6 font-mono text-[10px]">
                <div
                  className="absolute flex items-center justify-center rounded-sm border px-1 py-0.5"
                  style={{
                    left: leftPx,
                    width: Math.max(widthPx, 32),
                    borderColor: lbl.color,
                    color: lbl.color,
                  }}
                >
                  {lbl.label}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="mt-2 flex gap-4 text-[10px]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm bg-cyan-500" />
          <span className="text-[#8b949e]">1 (recessive)</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm bg-[#30363d]" />
          <span className="text-[#8b949e]">0 (dominant)</span>
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-3 w-3 rounded-sm bg-amber-500" />
          <span className="text-[#8b949e]">stuffed bit</span>
        </span>
      </div>
    </div>
  );
}
