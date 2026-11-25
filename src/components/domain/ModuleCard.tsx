interface ModuleCardProps {
  id: string;
  title: string;
  subtitle: string;
  lessonCount: number;
  status: 'available' | 'coming-soon' | 'completed';
  protocols: readonly string[];
  accentColor?: string;
}

const ACCENT_CODE: Record<string, string> = {
  cyan: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10',
  amber: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  yellow: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10',
  green: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
  violet: 'text-violet-400 border-violet-500/30 bg-violet-500/10',
  teal: 'text-teal-400 border-teal-500/30 bg-teal-500/10',
};

export function ModuleCard({
  id,
  title,
  subtitle,
  lessonCount,
  status,
  protocols,
  accentColor = 'cyan',
}: ModuleCardProps) {
  const codeBadge = ACCENT_CODE[accentColor] ?? ACCENT_CODE.cyan;
  const isReady = status === 'available' || status === 'completed';

  return (
    <div
      className={`h-full rounded-md border p-4 transition-colors flex flex-col justify-between ${
        isReady
          ? 'border-[#262d38] bg-[#11161f] group-hover:border-cyan-500/50 group-hover:bg-[#141a24]'
          : 'border-[#1c212b] bg-[#0e1219] opacity-75 group-hover:opacity-100 group-hover:border-[#2a313d]'
      }`}
    >
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${codeBadge}`}
          >
            MOD {id}
          </span>
          {status === 'available' ? (
            <span className="font-mono text-[11px] text-emerald-400">
              {lessonCount} lessons
            </span>
          ) : status === 'completed' ? (
            <span className="font-mono text-[11px] text-cyan-400">Completed</span>
          ) : (
            <span className="font-mono text-[11px] text-gray-500">Planned</span>
          )}
        </div>

        <h3 className="mb-1 text-sm font-semibold text-gray-100 group-hover:text-white">
          {title}
        </h3>
        <p className="mb-3 text-xs leading-relaxed text-gray-400">
          {subtitle}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-2.5 border-t border-[#1d232d]">
        {protocols.map((proto) => (
          <span
            key={proto}
            className="rounded bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[10px] text-gray-400 border border-[#1f2530]"
          >
            {proto}
          </span>
        ))}
      </div>
    </div>
  );
}
