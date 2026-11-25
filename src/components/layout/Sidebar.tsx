'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const MODULES = [
  { id: '00', slug: '00-program-lifecycle', title: 'Program Lifecycle', ready: true },
  { id: '01', slug: '01-firmware-c-cpp', title: 'Embedded C/C++ & MISRA', ready: true },
  { id: '02', slug: '02-mcu-fundamentals', title: 'MCU Fundamentals', ready: false },
  { id: '03', slug: '03-rtos-osek-trampoline', title: 'OSEK / Trampoline OS', ready: false },
  { id: '04', slug: '04-automotive-networks', title: 'CAN / CAN FD & J1939', ready: false },
  { id: '05', slug: '05-diagnostics-uds', title: 'ISO-TP & UDS', ready: false },
  { id: '06', slug: '06-autosar-classic', title: 'AUTOSAR Classic', ready: false },
  { id: '07', slug: '07-safety-and-quality', title: 'ISO 26262 & Quality', ready: false },
] as const;

const SIMULATORS = [
  { type: 'osek', tag: 'RTOS', label: 'OSEK Scheduler' },
  { type: 'can', tag: 'BUS', label: 'CAN / J1939 Analyzer' },
  { type: 'isotp', tag: 'TP', label: 'ISO-TP Transport' },
  { type: 'uds', tag: 'DIAG', label: 'UDS Virtual ECU' },
] as const;

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();

  return (
    <aside
      className={`h-screen shrink-0 bg-[#0d1117] border-r border-[#1e242e] flex flex-col transition-all duration-150 ${
        collapsed ? 'w-14' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-12 px-3 flex items-center justify-between border-b border-[#1e242e] shrink-0">
        {!collapsed && (
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <span className="h-6 w-6 rounded bg-amber-500/15 border border-amber-500/40 flex items-center justify-center font-mono text-[11px] font-bold text-amber-400">
              AE
            </span>
            <span className="font-semibold text-sm tracking-tight text-gray-100 truncate">
              AutoEmbedded
            </span>
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="h-7 w-7 rounded border border-transparent hover:border-[#2a313d] hover:bg-[#161b22] flex items-center justify-center text-gray-400 hover:text-gray-200 transition-colors ml-auto font-mono text-xs"
        >
          {collapsed ? '»' : '«'}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {!collapsed && (
          <div>
            <Link
              href="/"
              className={`flex items-center justify-between px-2.5 py-1.5 rounded text-xs font-medium transition-colors ${
                pathname === '/'
                  ? 'bg-[#161b22] text-gray-100 border border-[#2a313d]'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-[#161b22]/60'
              }`}
            >
              <span>Workbench Overview</span>
              <span className="font-mono text-[10px] text-gray-500">HOME</span>
            </Link>
          </div>
        )}

        {/* Curriculum */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Curriculum
              </span>
              <span className="font-mono text-[10px] text-gray-600">00–07</span>
            </div>
          )}
          <div className="space-y-0.5">
            {MODULES.map((mod) => {
              const href = `/curriculum/${mod.slug}`;
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={mod.id}
                  href={href}
                  title={mod.title}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded text-xs transition-colors ${
                    active
                      ? 'bg-cyan-500/10 text-cyan-300 border-l-2 border-cyan-400 font-medium'
                      : mod.ready
                      ? 'text-gray-300 hover:text-white hover:bg-[#161b22]'
                      : 'text-gray-500 hover:text-gray-400 hover:bg-[#161b22]/50'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] shrink-0 ${
                      active
                        ? 'text-cyan-400'
                        : mod.ready
                        ? 'text-amber-400'
                        : 'text-gray-600'
                    }`}
                  >
                    {mod.id}
                  </span>
                  {!collapsed && (
                    <span className="truncate flex-1">{mod.title}</span>
                  )}
                  {!collapsed && mod.ready && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Simulators */}
        <div>
          {!collapsed && (
            <div className="px-2.5 mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Simulators
              </span>
              <Link
                href="/simulators"
                className="font-mono text-[10px] text-cyan-400 hover:underline"
              >
                ALL
              </Link>
            </div>
          )}
          <div className="space-y-0.5">
            {SIMULATORS.map((sim) => {
              const href = `/simulators/${sim.type}`;
              const active = pathname === href;
              return (
                <Link
                  key={sim.type}
                  href={href}
                  title={sim.label}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded text-xs transition-colors ${
                    active
                      ? 'bg-cyan-500/10 text-cyan-300 border-l-2 border-cyan-400 font-medium'
                      : 'text-gray-300 hover:text-white hover:bg-[#161b22]'
                  }`}
                >
                  <span className="font-mono text-[10px] w-8 shrink-0 text-gray-500">
                    {sim.tag}
                  </span>
                  {!collapsed && <span className="truncate">{sim.label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Hardware Target Footer */}
      {!collapsed && (
        <div className="p-3 border-t border-[#1e242e] bg-[#0b0e14]/60">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-gray-500">Target MCU</span>
            <span className="font-mono text-amber-400 font-medium">STM32F407VG</span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-gray-600 mt-0.5 font-mono">
            <span>Cortex-M4F</span>
            <span>MISRA C:2012</span>
          </div>
        </div>
      )}
    </aside>
  );
}
