'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const MODULES = [
  { id: '00', slug: '00-mcu-fundamentals', title: 'MCU Fundamentals', color: 'cyan' },
  { id: '01', slug: '01-osek-vdx', title: 'OSEK/VDX & AUTOSAR OS', color: 'amber' },
  { id: '02', slug: '02-can-bus', title: 'CAN / CAN FD Bus', color: 'yellow' },
  { id: '03', slug: '03-j1939', title: 'SAE J1939', color: 'green' },
  { id: '04', slug: '04-iso-tp', title: 'ISO-TP (ISO 15765-2)', color: 'violet' },
  { id: '05', slug: '05-uds', title: 'UDS (ISO 14229)', color: 'teal' },
] as const;

const SIMULATORS = [
  { type: 'osek', label: 'OSEK Scheduler', color: 'cyan' },
  { type: 'can', label: 'CAN Bus Analyzer', color: 'amber' },
  { type: 'isotp', label: 'ISO-TP Transport', color: 'violet' },
  { type: 'uds', label: 'UDS Diagnostic', color: 'teal' },
] as const;

type AccentColor = 'cyan' | 'amber' | 'yellow' | 'green' | 'violet' | 'teal';

const ACCENT_TEXT: Record<AccentColor, string> = {
  cyan: 'text-cyan-400',
  amber: 'text-amber-400',
  yellow: 'text-yellow-400',
  green: 'text-green-400',
  violet: 'text-violet-400',
  teal: 'text-teal-400',
};

const ACCENT_BG: Record<AccentColor, string> = {
  cyan: 'bg-cyan-500/10',
  amber: 'bg-amber-500/10',
  yellow: 'bg-yellow-500/10',
  green: 'bg-green-500/10',
  violet: 'bg-violet-500/10',
  teal: 'bg-teal-500/10',
};

function NavItem({
  href,
  label,
  active,
  className = '',
}: {
  href: string;
  label: string;
  active: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`block px-3 py-1.5 text-xs rounded transition-all duration-100 font-mono ${
        active
          ? 'bg-cyan-500/10 text-cyan-400 border-l-2 border-cyan-400'
          : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
      } ${className}`}
    >
      {label}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [modulesOpen, setModulesOpen] = useState(true);
  const [simsOpen, setSimsOpen] = useState(true);
  const [search, setSearch] = useState('');

  const toggle = useCallback(() => setCollapsed((c) => !c), []);

  if (collapsed) {
    return (
      <aside className="w-10 bg-[#0d1117] border-r border-white/5 flex flex-col items-center py-3 gap-3 flex-shrink-0">
        <button
          onClick={toggle}
          className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/5 text-gray-500 hover:text-gray-300 transition-colors"
          title="Expand sidebar"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
            <path d="M4 7l4-4 1 1-3 3 3 3-1 1-4-4z" />
          </svg>
        </button>
        <div className="flex-1 flex flex-col items-center gap-2 mt-2">
          {MODULES.map((m) => (
            <Link
              key={m.id}
              href={`/curriculum/${m.slug}`}
              title={m.title}
              className={`w-7 h-7 flex items-center justify-center rounded text-[10px] font-mono font-bold border transition-colors ${
                pathname.includes(m.slug)
                  ? `${ACCENT_BG[m.color]} ${ACCENT_TEXT[m.color]} border-current/30`
                  : 'bg-white/3 text-gray-600 border-white/5 hover:border-white/10 hover:text-gray-400'
              }`}
            >
              {m.id}
            </Link>
          ))}
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-56 flex-shrink-0 bg-[#0d1117] border-r border-white/5 flex flex-col overflow-hidden">
      {/* Sidebar header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-white/5">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-5 h-5 rounded bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
            <span className="text-[8px] font-mono font-bold text-cyan-400">AE</span>
          </div>
          <span className="text-xs font-mono font-semibold text-gray-300 group-hover:text-cyan-400 transition-colors">
            AutoEmbedded
          </span>
        </Link>
        <button
          onClick={toggle}
          className="w-5 h-5 flex items-center justify-center rounded hover:bg-white/5 text-gray-600 hover:text-gray-400 transition-colors"
          title="Collapse sidebar"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
            <path d="M8 6L4 2 3 3l3 3-3 3 1 1 4-4z" />
          </svg>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-2 border-b border-white/5">
        <div className="relative">
          <svg
            className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-600"
            fill="none"
            viewBox="0 0 16 16"
            stroke="currentColor"
          >
            <circle cx="6.5" cy="6.5" r="4.5" strokeWidth="1.5" />
            <path d="M11 11l3 3" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            type="text"
            placeholder="Search lessons..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-6 pr-2 py-1 text-xs font-mono bg-white/3 border border-white/5 rounded text-gray-400 placeholder-gray-700 focus:outline-none focus:border-cyan-500/30 focus:bg-white/5 transition-colors"
          />
        </div>
      </div>

      {/* Nav content */}
      <nav className="flex-1 overflow-y-auto py-2 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
        {/* Home */}
        <div className="px-3 mb-2">
          <NavItem href="/" label="⌂ Dashboard" active={pathname === '/'} />
        </div>

        {/* Modules section */}
        <div className="px-3 mb-1">
          <button
            onClick={() => setModulesOpen((o) => !o)}
            className="w-full flex items-center justify-between py-1 text-[10px] font-mono text-gray-600 uppercase tracking-widest hover:text-gray-400 transition-colors"
          >
            <span>// Modules</span>
            <span className={`transition-transform ${modulesOpen ? 'rotate-90' : ''}`}>▸</span>
          </button>
        </div>

        {modulesOpen && (
          <div className="mb-3">
            {MODULES.map((mod) => {
              const active = pathname.includes(mod.slug);
              return (
                <div key={mod.id} className="px-3">
                  <Link
                    href={`/curriculum/${mod.slug}`}
                    className={`flex items-center gap-2 py-1.5 px-2 text-xs rounded transition-all duration-100 group ${
                      active
                        ? `${ACCENT_BG[mod.color]} border-l-2 ${ACCENT_TEXT[mod.color].replace('text-', 'border-')}`
                        : 'hover:bg-white/3'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 flex-shrink-0 flex items-center justify-center rounded text-[9px] font-mono font-bold ${
                        active ? `${ACCENT_BG[mod.color]} ${ACCENT_TEXT[mod.color]}` : 'bg-white/5 text-gray-600 group-hover:text-gray-400'
                      }`}
                    >
                      {mod.id}
                    </span>
                    <span
                      className={`font-mono truncate ${
                        active ? ACCENT_TEXT[mod.color] : 'text-gray-500 group-hover:text-gray-300'
                      }`}
                    >
                      {mod.title}
                    </span>
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        {/* Simulators section */}
        <div className="px-3 mb-1">
          <button
            onClick={() => setSimsOpen((o) => !o)}
            className="w-full flex items-center justify-between py-1 text-[10px] font-mono text-gray-600 uppercase tracking-widest hover:text-gray-400 transition-colors"
          >
            <span>// Simulators</span>
            <span className={`transition-transform ${simsOpen ? 'rotate-90' : ''}`}>▸</span>
          </button>
        </div>

        {simsOpen && (
          <div className="mb-3">
            {SIMULATORS.map((sim) => {
              const href = `/simulators/${sim.type}`;
              const active = pathname === href;
              return (
                <div key={sim.type} className="px-3">
                  <Link
                    href={href}
                    className={`flex items-center gap-2 py-1.5 px-2 text-xs rounded transition-all duration-100 group ${
                      active ? `${ACCENT_BG[sim.color]} border-l-2 ${ACCENT_TEXT[sim.color].replace('text-', 'border-')}` : 'hover:bg-white/3'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? ACCENT_TEXT[sim.color].replace('text-', 'bg-') : 'bg-gray-700 group-hover:bg-gray-500'}`} />
                    <span className={`font-mono truncate ${active ? ACCENT_TEXT[sim.color] : 'text-gray-500 group-hover:text-gray-300'}`}>
                      {sim.label}
                    </span>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </nav>

      {/* Sidebar footer */}
      <div className="px-3 py-2 border-t border-white/5">
        <div className="text-[9px] font-mono text-gray-700 leading-relaxed">
          <div>OSEK/VDX 2.2.3 · AUTOSAR R22-11</div>
          <div>CAN 2.0A/B · ISO 15765-2 · ISO 14229</div>
        </div>
      </div>
    </aside>
  );
}
