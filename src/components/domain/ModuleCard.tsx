interface ModuleCardProps {
  id: string;
  title: string;
  subtitle: string;
  lessonCount: number;
  status: 'available' | 'coming-soon' | 'completed';
  protocols: readonly string[];
  accentColor?: string;
}

const ACCENT_BORDER: Record<string, string> = {
  cyan: 'group-hover:border-cyan-500/40',
  amber: 'group-hover:border-amber-500/40',
  yellow: 'group-hover:border-yellow-500/40',
  green: 'group-hover:border-green-500/40',
  violet: 'group-hover:border-violet-500/40',
  teal: 'group-hover:border-teal-500/40',
};

const ACCENT_BADGE: Record<string, string> = {
  cyan: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  yellow: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
  green: 'bg-green-500/10 text-green-400 border-green-500/30',
  violet: 'bg-violet-500/10 text-violet-400 border-violet-500/30',
  teal: 'bg-teal-500/10 text-teal-400 border-teal-500/30',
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
  const hoverBorder = ACCENT_BORDER[accentColor] ?? ACCENT_BORDER.cyan;
  const numBadge = ACCENT_BADGE[accentColor] ?? ACCENT_BADGE.cyan;

  return (
    <div
      className={`h-full rounded-lg border border-[#30363d] bg-[#161b22] p-5 transition-all duration-150 ${hoverBorder} flex flex-col justify-between`}
    >
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs font-bold ${numBadge}`}
          >
            MOD {id}
          </span>
          <span className="rounded border border-white/10 bg-[#0d1117] px-2 py-0.5 font-mono text-[11px] text-gray-400">
            {status === 'completed'
              ? 'COMPLETED'
              : status === 'coming-soon'
              ? 'SOON'
              : `${lessonCount} LESSONS`}
          </span>
        </div>

        <h3 className="mb-1.5 font-mono text-base font-semibold text-gray-100 group-hover:text-white">
          {title}
        </h3>
        <p className="mb-4 text-xs leading-relaxed text-gray-400">
          {subtitle}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5 pt-3 border-t border-white/5">
        {protocols.map((proto) => (
          <span
            key={proto}
            className="rounded bg-[#0d1117] px-2 py-0.5 font-mono text-[11px] text-gray-400 border border-white/5"
          >
            {proto}
          </span>
        ))}
      </div>
    </div>
  );
}
