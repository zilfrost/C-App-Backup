'use client';

interface HexDumpProps {
  data: Uint8Array | number[];
  highlightIndices?: number[];
  label?: string;
}

export function HexDump({ data, highlightIndices = [], label }: HexDumpProps) {
  const bytes = Array.from(data);
  const rows: number[][] = [];
  for (let i = 0; i < bytes.length; i += 16) {
    rows.push(bytes.slice(i, i + 16));
  }
  const highlightSet = new Set(highlightIndices);

  return (
    <div className="rounded border border-[#30363d] bg-[#0d1117] p-3">
      {label && (
        <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8b949e]">
          {label}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full font-mono text-xs">
          <thead>
            <tr className="text-[#8b949e]">
              <th className="pr-4 text-left">Offset</th>
              <th className="pr-4 text-left">Hex</th>
              <th className="text-left">ASCII</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIdx) => {
              const offset = rowIdx * 16;
              return (
                <tr key={rowIdx} className="leading-6">
                  <td className="pr-4 text-[#8b949e]">
                    {offset.toString(16).padStart(4, '0').toUpperCase()}
                  </td>
                  <td className="pr-4">
                    <span className="flex flex-wrap gap-[2px]">
                      {row.map((byte, colIdx) => {
                        const absIdx = offset + colIdx;
                        const isHighlighted = highlightSet.has(absIdx);
                        return (
                          <span
                            key={colIdx}
                            className={`inline-block w-6 text-center ${
                              isHighlighted
                                ? 'rounded bg-amber-500/30 text-amber-300'
                                : 'text-[#e6edf3]'
                            }`}
                          >
                            {byte.toString(16).padStart(2, '0').toUpperCase()}
                          </span>
                        );
                      })}
                      {/* Pad short rows */}
                      {Array.from({ length: 16 - row.length }).map((_, i) => (
                        <span key={`pad-${i}`} className="inline-block w-6" />
                      ))}
                    </span>
                  </td>
                  <td>
                    <span className="text-[#8b949e]">
                      {row.map((byte) => {
                        const ch = byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.';
                        return ch;
                      }).join('')}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-1 text-right text-xs text-[#8b949e]">
        {bytes.length} bytes
      </div>
    </div>
  );
}
