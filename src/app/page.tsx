import Link from 'next/link';
import { ModuleCard } from '@/components/domain/ModuleCard';
import { PageWrapper } from '@/components/layout/PageWrapper';

const MODULES = [
  {
    id: '00',
    slug: '00-program-lifecycle',
    title: 'Program Lifecycle',
    subtitle: 'Reset vectors, startup code, linker scripts, stack/heap, Cortex-M boot',
    lessonCount: 3,
    status: 'available' as const,
    protocols: ['Cortex-M4', 'Linker', 'Startup'],
    color: 'cyan',
  },
  {
    id: '01',
    slug: '01-firmware-c-cpp',
    title: 'Embedded C/C++ & MISRA',
    subtitle: 'volatile registers, bit manipulation, fixed-width types, MISRA C:2012',
    lessonCount: 4,
    status: 'available' as const,
    protocols: ['C11/C++', 'MISRA C', 'STM32F407'],
    color: 'amber',
  },
  {
    id: '02',
    slug: '02-mcu-fundamentals',
    title: 'MCU Fundamentals',
    subtitle: 'NVIC interrupts, timers, DMA, cache coherence, peripheral buses',
    lessonCount: 0,
    status: 'coming-soon' as const,
    protocols: ['STM32F407', 'NVIC', 'DMA'],
    color: 'yellow',
  },
  {
    id: '03',
    slug: '03-rtos-osek-trampoline',
    title: 'OSEK / Trampoline OS',
    subtitle: 'OIL config, task states, Priority Ceiling Protocol, alarms, ISR2',
    lessonCount: 0,
    status: 'coming-soon' as const,
    protocols: ['OSEK', 'OIL', 'Trampoline'],
    color: 'green',
  },
  {
    id: '04',
    slug: '04-automotive-networks',
    title: 'CAN / CAN FD & J1939',
    subtitle: 'Frame arbitration, bit stuffing, CRC-15, PGN/SPN decoding',
    lessonCount: 0,
    status: 'coming-soon' as const,
    protocols: ['CAN 2.0B', 'CAN FD', 'J1939'],
    color: 'violet',
  },
  {
    id: '05',
    slug: '05-diagnostics-uds',
    title: 'ISO-TP & UDS (ISO 14229)',
    subtitle: 'SF/FF/CF/FC transport, diagnostic services, SID/NRC, security access',
    lessonCount: 0,
    status: 'coming-soon' as const,
    protocols: ['ISO-TP', 'UDS', 'ISO 14229'],
    color: 'teal',
  },
  {
    id: '06',
    slug: '06-autosar-classic',
    title: 'AUTOSAR Classic',
    subtitle: 'BSW layers, RTE contracts, Virtual Functional Bus, ARXML',
    lessonCount: 0,
    status: 'coming-soon' as const,
    protocols: ['AUTOSAR', 'RTE', 'BSW'],
    color: 'cyan',
  },
  {
    id: '07',
    slug: '07-safety-and-quality',
    title: 'ISO 26262 & Quality',
    subtitle: 'ASIL decomposition, static analysis, deterministic verification',
    lessonCount: 0,
    status: 'coming-soon' as const,
    protocols: ['ISO 26262', 'ASIL', 'QA'],
    color: 'amber',
  },
] as const;

const ACTIVE_CPP_LESSONS = [
  {
    slug: 'firmware-volatile-01',
    title: 'volatile and Memory-Mapped Registers',
    tag: 'C11 §6.7.3',
  },
  {
    slug: 'firmware-bit-operations-01',
    title: 'Bit Manipulation & Atomic BSRR Writes',
    tag: 'STM32 GPIO',
  },
  {
    slug: 'firmware-fixed-width-types-01',
    title: 'Fixed-Width Types & Endianness',
    tag: 'stdint.h',
  },
  {
    slug: 'firmware-misra-rules-01',
    title: 'MISRA C:2012 Determinism Rules',
    tag: 'Rule 21.3 / 17.2',
  },
] as const;

const SIMULATORS = [
  {
    href: '/simulators/osek',
    code: 'RTOS',
    title: 'OSEK / VDX Scheduler',
    desc: 'Priority preemption & Immediate PCP resource ceiling.',
  },
  {
    href: '/simulators/can',
    code: 'CAN',
    title: 'CAN 2.0B / J1939 Analyzer',
    desc: 'Bit-stuffing, CRC-15, bus arbitration & PGN/SPN decoder.',
  },
  {
    href: '/simulators/isotp',
    code: 'ISO-TP',
    title: 'ISO 15765-2 Transport',
    desc: 'SF/FF/CF segmentation & Flow Control (BS / STmin).',
  },
  {
    href: '/simulators/uds',
    code: 'UDS',
    title: 'ISO 14229 Virtual ECU',
    desc: 'Diagnostic sessions, DIDs, Seed/Key & NRC handling.',
  },
] as const;

export default function HomePage() {
  return (
    <PageWrapper maxWidth="7xl">
      {/* Workbench Header & Target Hardware Strip */}
      <div className="mb-8 rounded-md border border-[#232933] bg-[#11161f] p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                Automotive Embedded Workbench
              </span>
              <span className="text-gray-600">·</span>
              <span className="font-mono text-[11px] text-gray-400">
                STM32F407VG (Cortex-M4F)
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-gray-100">
              Bare-Metal C/C++, RTOS &amp; In-Vehicle Protocols
            </h1>
            <p className="mt-1 text-sm text-gray-400 max-w-2xl">
              Structured firmware engineering curriculum paired with deterministic protocol and scheduler simulators.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            {[
              { label: 'Target Flash', value: '1024 KB' },
              { label: 'Target SRAM', value: '192 KB' },
              { label: 'Lessons Ready', value: '7 / 21 Q' },
              { label: 'Simulators', value: '4 Active' },
            ].map((spec) => (
              <div
                key={spec.label}
                className="rounded border border-[#232933] bg-[#0b0e14] px-3 py-2"
              >
                <div className="text-[10px] uppercase tracking-wider text-gray-500">
                  {spec.label}
                </div>
                <div className="font-mono text-sm font-semibold text-gray-100 mt-0.5">
                  {spec.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Two-Column Workbench Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 cols: C/C++ Active Track + Full Syllabus */}
        <div className="xl:col-span-2 space-y-6">
          {/* Active C/C++ Quick Access */}
          <section className="rounded-md border border-amber-500/25 bg-[#11161f] p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-gray-100">
                  Active Track: Module 01 — Embedded C/C++ &amp; MISRA
                </h2>
                <p className="text-xs text-gray-400">
                  Start here for C/C++ register access, bit operations, fixed-width types, and MISRA C:2012.
                </p>
              </div>
              <Link
                href="/curriculum/01-firmware-c-cpp"
                className="shrink-0 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-mono text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                Open Module 01
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ACTIVE_CPP_LESSONS.map((l, idx) => (
                <Link
                  key={l.slug}
                  href={`/curriculum/01-firmware-c-cpp/${l.slug}`}
                  className="flex items-center justify-between gap-2 rounded border border-[#232933] bg-[#0b0e14] px-3 py-2 hover:border-amber-500/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] text-amber-400 shrink-0">
                      01.{idx + 1}
                    </span>
                    <span className="text-xs text-gray-200 truncate">{l.title}</span>
                  </div>
                  <span className="font-mono text-[10px] text-gray-500 shrink-0">
                    {l.tag}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* All 8 Modules */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Curriculum Syllabus (Modules 00–07)
              </h2>
              <span className="font-mono text-[11px] text-gray-500">
                2 modules populated · 6 planned
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MODULES.map((mod) => (
                <Link
                  key={mod.id}
                  href={`/curriculum/${mod.slug}`}
                  className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-md"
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
          </section>
        </div>

        {/* Right Rail: Interactive Simulators & Module 00 */}
        <div className="space-y-6">
          <section className="rounded-md border border-[#232933] bg-[#11161f] p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Interactive Simulators
              </h2>
              <Link
                href="/simulators"
                className="font-mono text-[11px] text-cyan-400 hover:underline"
              >
                Hub →
              </Link>
            </div>
            <div className="space-y-2">
              {SIMULATORS.map((sim) => (
                <Link
                  key={sim.href}
                  href={sim.href}
                  className="block rounded border border-[#232933] bg-[#0b0e14] p-3 hover:border-cyan-500/50 transition-colors"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-gray-100">
                      {sim.title}
                    </span>
                    <span className="font-mono text-[10px] text-cyan-400 border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 rounded">
                      {sim.code}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    {sim.desc}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          <section className="rounded-md border border-[#232933] bg-[#11161f] p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Module 00: Boot Sequence
              </h2>
              <Link
                href="/curriculum/00-program-lifecycle"
                className="font-mono text-[11px] text-cyan-400 hover:underline"
              >
                Open →
              </Link>
            </div>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link
                  href="/curriculum/00-program-lifecycle/program-lifecycle-reset-01"
                  className="block rounded px-2 py-1.5 text-gray-300 hover:bg-[#0b0e14] hover:text-cyan-300 transition-colors"
                >
                  00.1 Reset Vector &amp; VTOR Relocation
                </Link>
              </li>
              <li>
                <Link
                  href="/curriculum/00-program-lifecycle/program-lifecycle-startup-01"
                  className="block rounded px-2 py-1.5 text-gray-300 hover:bg-[#0b0e14] hover:text-cyan-300 transition-colors"
                >
                  00.2 Startup Code, FPU &amp; .data/.bss
                </Link>
              </li>
              <li>
                <Link
                  href="/curriculum/00-program-lifecycle/program-lifecycle-linker-01"
                  className="block rounded px-2 py-1.5 text-gray-300 hover:bg-[#0b0e14] hover:text-cyan-300 transition-colors"
                >
                  00.3 Linker Scripts, VMA vs LMA
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </PageWrapper>
  );
}
