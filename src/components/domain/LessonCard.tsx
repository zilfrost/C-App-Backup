interface LessonCardProps {
  index: number;
  title: string;
  estimatedMinutes: number;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  tags: string[];
  slug: string;
}

const DIFFICULTY_STYLE: Record<LessonCardProps['difficulty'], string> = {
  beginner: 'bg-green-500/10 text-green-400 border-green-500/20',
  intermediate: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  advanced: 'bg-red-500/10 text-red-400 border-red-500/20',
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
    <div className="rounded-lg border border-[#30363d] bg-[#161b22] p-4 transition-all duration-150 group-hover:border-cyan-500/40 group-hover:bg-[#1a2029]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/10 bg-[#0d1117] font-mono text-xs font-bold text-cyan-400">
            {String(index).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <h3 className="truncate font-mono text-sm font-semibold text-gray-100 group-hover:text-cyan-300">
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
          <span className="rounded border border-white/10 bg-[#0d1117] px-2 py-0.5 font-mono text-[11px] text-gray-400">
            {estimatedMinutes} min
          </span>
        </div>
      </div>

      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 pl-10">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded bg-[#0d1117] px-1.5 py-0.5 font-mono text-[10px] text-gray-500 border border-white/5"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
