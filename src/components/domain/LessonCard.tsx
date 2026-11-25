interface LessonCardProps {
  index: number;
  title: string;
  estimatedMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  slug: string;
}

const DIFFICULTY_STYLE: Record<LessonCardProps['difficulty'], string> = {
  beginner: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
  intermediate: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  advanced: 'bg-red-500/10 text-red-400 border-red-500/25',
};

export function LessonCard({
  index,
  title,
  estimatedMinutes,
  difficulty,
  tags,
  slug,
}: LessonCardProps) {
  return (
    <div className="rounded-md border border-[#232933] bg-[#11161f] px-4 py-3.5 transition-colors group-hover:border-cyan-500/50 group-hover:bg-[#141a24]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#262d38] bg-[#0b0e14] font-mono text-xs font-semibold text-cyan-400">
            {String(index).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-gray-100 group-hover:text-cyan-300">
              {title}
            </h3>
            <p className="truncate font-mono text-[11px] text-gray-500">{slug}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[11px] capitalize ${DIFFICULTY_STYLE[difficulty]}`}
          >
            {difficulty}
          </span>
          <span className="rounded border border-[#232933] bg-[#0b0e14] px-2 py-0.5 font-mono text-[11px] text-gray-400">
            {estimatedMinutes} min
          </span>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 pl-10">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[10px] text-gray-400 border border-[#1d232d]"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
