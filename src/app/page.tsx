import Link from 'next/link';
import { ModuleCard } from '@/components/domain/ModuleCard';
import { PageWrapper } from '@/components/layout/PageWrapper';

const MODULES = [
  {
    id: '00',
    slug: '00-mcu-fundamentals',
    title: 'MCU Fundamentals',
    subtitle: 'Reset vectors, startup code, stack/heap, Cortex-M boot sequence',
    lessonCount: 8,
    status: 'available' as const,
    protocols: ['Cortex-M', 'Linker', 'CMSIS'],
    color: 'cyan',
  },
  {
    id: '01',
    slug: '01-osek-vdx',
    title: 'OSEK/VDX & AUTOSAR OS',
    subtitle: 'OIL config, task states, PCP, alarms, ISR categories',
    lessonCount: 12,
    status: 'available' as const,
    protocols: ['OSEK', 'OIL', 'AUTOSAR OS'],
    color: 'amber',
  },
  {
    id: '02',
    slug: '02-can-bus',
    title: 'CAN / CAN FD Bus',
    subtitle: 'Frame arbitration, bit stuffing, error frames, NRZ encoding',
    lessonCount: 10,
    status: 'available' as const,
    protocols: ['CAN 2.0A', 'CAN 2.0B', 'CAN FD'],
    color: 'yellow',
  },
  {
    id: '03',
    slug: '03-j1939',
    title: 'SAE J1939',
    subtitle: 'PGN structure, SPN decoding, address claiming, transport protocol',
    lessonCount: 9,
    status: 'available' as const,
    protocols: ['J1939', 'PGN', 'SPN'],
    color: 'green',
  },
  {
    id: '04',
    slug: '04-iso-tp',
    title: 'ISO-TP (ISO 15765-2)',
    subtitle: 'SF/FF/CF/FC frame types, block size, STmin, flow control',
    lessonCount: 7,
    status: 'available' as const,
    protocols: ['ISO-TP', 'ISO 15765-2'],
    color: 'violet',
  },
  {
    id: '05',
    slug: '05-uds',
    title: 'UDS (ISO 14229)',
    subtitle: 'Diagnostic services, SID/NRC, security access, DTCs',
    lessonCount: 11,
    status: 'available' as const,
    protocols: ['UDS', 'ISO 14229', 'OBD-II'],
    color: 'teal',
  },
] as const;

export default function HomePage() {
  return (
    <PageWrapper>
      {/* Hero Header */}
      <div className="mb-10">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest">
            OS_StartOS(OSDEFAULTAPPMODE)
          </span>
        </div>
        <h1 className="text-3xl font-bold text-gray-100 mb-3">
          AutoEmbedded Academy
        </h1>
        <p className="text-gray-400 max-w-2xl leading-relaxed">
          Master automotive embedded software through interactive simulators and
          structured lessons. From OSEK task scheduling to UDS diagnostic sessions —
          learn by doing, not just reading.
        </p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
        {[
          { label: 'Modules', value: '6', color: 'cyan' },
          { label: 'Lessons', value: '57', color: 'amber' },
          { label: 'Simulators', value: '4', color: 'violet' },
          { label: 'Protocols', value: '12', color: 'green' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[#161b22] border border-white/5 rounded-lg p-4 flex flex-col"
          >
            <span
              className={`text-2xl font-bold font-mono ${
                stat.color === 'cyan'
                  ? 'text-cyan-400'
                  : stat.color === 'amber'
                  ? 'text-amber-400'
                  : stat.color === 'violet'
                  ? 'text-violet-400'
                  : 'text-green-400'
              }`}
            >
              {stat.value}
            </span>
            <span className="text-xs text-gray-500 mt-1">{stat.label}</span>
          </div>
        ))}
      </div>

      {/* Module Grid */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-mono text-gray-400 uppercase tracking-widest">
            // Curriculum Modules
          </h2>
          <span className="text-xs text-gray-600 font-mono">
            {MODULES.length} modules available
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {MODULES.map((mod) => (
            <Link
              key={mod.id}
              href={`/curriculum/${mod.slug}`}
              className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-lg"
            >
              <ModuleCard
                id={mod.id}
                title={mod.title}
                subtitle={mod.subtitle}
                lessonCount={mod.lessonCount}
                status={mod.status}
                protocols={mod.protocols}
                accentColor={mod.color}
              />
            </Link>
          ))}
        </div>
      </div>

      {/* Quick links */}
      <div className="mt-10 pt-6 border-t border-white/5">
        <p className="text-xs font-mono text-gray-600 mb-3">
          {'/* Quick Navigation */'}
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'OSEK Scheduler', href: '/simulators/osek' },
            { label: 'CAN Bus Analyzer', href: '/simulators/can' },
            { label: 'ISO-TP Transport', href: '/simulators/isotp' },
            { label: 'UDS Diagnostic', href: '/simulators/uds' },
          ].map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="px-3 py-1.5 text-xs font-mono bg-[#161b22] hover:bg-[#1f2937] border border-white/5 hover:border-cyan-500/30 text-gray-400 hover:text-cyan-400 rounded transition-all duration-150"
            >
              {link.label} →
            </Link>
          ))}
        </div>
      </div>
    </PageWrapper>
  );
}
