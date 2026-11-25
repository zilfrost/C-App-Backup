'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function TopBar() {
  const pathname = usePathname();
  const segments = pathname.split('/').filter(Boolean);

  return (
    <header className="h-12 shrink-0 border-b border-[#1e242e] bg-[#0d1117] px-5 flex items-center justify-between gap-4">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs min-w-0">
        <Link
          href="/"
          className="text-gray-400 hover:text-gray-100 transition-colors font-medium shrink-0"
        >
          Workbench
        </Link>
        {segments.map((seg, i) => {
          const href = '/' + segments.slice(0, i + 1).join('/');
          const isLast = i === segments.length - 1;
          return (
            <span key={href} className="flex items-center gap-2 min-w-0">
              <span className="text-gray-600 font-mono">/</span>
              {isLast ? (
                <span className="font-mono text-gray-200 truncate">{seg}</span>
              ) : (
                <Link
                  href={href}
                  className="font-mono text-gray-400 hover:text-cyan-400 transition-colors truncate"
                >
                  {seg}
                </Link>
              )}
            </span>
          );
        })}
      </div>

      {/* Status & Target Pill */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-2 rounded border border-[#232933] bg-[#11161f] px-2.5 py-1 text-[11px] font-mono">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="text-gray-400">CORE ENGINES</span>
          <span className="text-emerald-400 font-semibold">21/21 PASS</span>
        </div>
        <div className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-mono text-amber-300">
          ARMv7E-M · 168 MHz
        </div>
      </div>
    </header>
  );
}
