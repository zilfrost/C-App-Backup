import Link from 'next/link';
import { PageWrapper } from '@/components/layout/PageWrapper';

const SIMULATORS = [
  {
    type: 'osek',
    title: 'OSEK Scheduler',
    subtitle: 'Task State Machine Visualizer',
    description:
      'Interactive OSEK/VDX 2.2.3 task scheduler. Declare tasks with priorities, activate them, observe preemption and Priority Ceiling Protocol in real time. See the Gantt chart update tick by tick.',
    protocols: ['OSEK OS', 'PCP', 'BCC1/ECC1'],
    color: 'cyan',
    icon: '⚙',
    features: ['Priority preemption', 'Resource management (PCP)', 'Task state Gantt chart', 'OIL-style config'],
  },
  {
    type: 'can',
    title: 'CAN Bus Analyzer',
    subtitle: 'Frame Arbitration & Bit-Level Visualizer',
    description:
      'Simulate CAN 2.0A/B frame arbitration, bit stuffing violations, error frames, and bus-off scenarios. Visualize dominant/recessive bit streams with real-time bit timing diagrams.',
    protocols: ['CAN 2.0A', 'CAN 2.0B', 'CAN FD'],
    color: 'amber',
    icon: '⚡',
    features: ['Bit-level arbitration', 'Error frame injection', 'CRC validation', 'DLC decoding'],
  },
  {
    type: 'isotp',
    title: 'ISO-TP Transport',
    subtitle: 'Multi-Frame Segmentation Protocol',
    description:
      'Walk through ISO 15765-2 segmentation and reassembly. Configure block size (BS) and STmin, inject Flow Control frames, and watch SF/FF/CF/FC sequences animate byte by byte.',
    protocols: ['ISO-TP', 'ISO 15765-2'],
    color: 'violet',
    icon: '📦',
    features: ['SF/FF/CF/FC frames', 'Flow control tuning', 'Byte-level animation', 'Timeout simulation'],
  },
  {
    type: 'uds',
    title: 'UDS Diagnostic',
    subtitle: 'ISO 14229 Session & Service Explorer',
    description:
      'Craft UDS diagnostic requests: session control, security access seed/key, read/write DID, and fault code management. See NRC responses and security state machine transitions.',
    protocols: ['UDS', 'ISO 14229', 'KWP2000'],
    color: 'teal',
    icon: '🔧',
    features: ['Service ID explorer', 'Security access flow', 'DTC management', 'NRC decoder'],
  },
] as const;

type SimColor = 'cyan' | 'amber' | 'violet' | 'teal';

const COLOR_MAP: Record<SimColor, { border: string; badge: string; text: string; bg: string; dot: string }> = {
  cyan: {
    border: 'border-cyan-500/20 hover:border-cyan-500/50',
    badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    text: 'text-cyan-400',
    bg: 'bg-cyan-500/5',
    dot: 'bg-cyan-400',
  },
  amber: {
    border: 'border-amber-500/20 hover:border-amber-500/50',
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    text: 'text-amber-400',
    bg: 'bg-amber-500/5',
    dot: 'bg-amber-400',
  },
  violet: {
    border: 'border-violet-500/20 hover:border-violet-500/50',
    badge: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
    text: 'text-violet-400',
    bg: 'bg-violet-500/5',
    dot: 'bg-violet-400',
  },
  teal: {
    border: 'border-teal-500/20 hover:border-teal-500/50',
    badge: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    text: 'text-teal-400',
    bg: 'bg-teal-500/5',
    dot: 'bg-teal-400',
  },
};

export default function SimulatorsPage() {
  return (
    <PageWrapper>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
          <span className="text-xs font-mono text-violet-400 uppercase tracking-widest">
            Simulation Environment v1.0
          </span>
        </div>
        <h1 className="text-2xl font-bold text-gray-100 mb-2">
          Protocol Simulators
        </h1>
        <p className="text-gray-400 max-w-2xl text-sm leading-relaxed">
          Hands-on interactive tools that let you observe automotive protocols in action.
          Each simulator is backed by a deterministic state-machine engine running
          real protocol logic — not approximations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {SIMULATORS.map((sim) => {
          const colors = COLOR_MAP[sim.color];
          return (
            <Link
              key={sim.type}
              href={`/simulators/${sim.type}`}
              className={`group block bg-[#161b22] border ${colors.border} rounded-lg p-5 transition-all duration-200 hover:bg-[#1a2130] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500`}
            >
              {/* Card header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-lg ${colors.bg} border ${colors.border} flex items-center justify-center text-xl`}>
                    {sim.icon}
                  </div>
                  <div>
                    <h3 className={`font-semibold text-sm ${colors.text}`}>
                      {sim.title}
                    </h3>
                    <p className="text-xs text-gray-500">{sim.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <div className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
                  <span className="text-xs text-gray-600">LIVE</span>
                </div>
              </div>

              {/* Description */}
              <p className="text-xs text-gray-400 leading-relaxed mb-4">
                {sim.description}
              </p>

              {/* Protocol badges */}
              <div className="flex flex-wrap gap-1.5 mb-4">
                {sim.protocols.map((proto) => (
                  <span
                    key={proto}
                    className={`px-2 py-0.5 text-xs rounded border font-mono ${colors.badge}`}
                  >
                    {proto}
                  </span>
                ))}
              </div>

              {/* Features list */}
              <div className="border-t border-white/5 pt-3">
                <ul className="grid grid-cols-2 gap-1">
                  {sim.features.map((feature) => (
                    <li key={feature} className="flex items-center gap-1.5 text-xs text-gray-500">
                      <span className={`text-[10px] ${colors.text}`}>▸</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              {/* CTA */}
              <div className={`mt-4 text-xs font-mono ${colors.text} group-hover:translate-x-1 transition-transform duration-150`}>
                Launch Simulator →
              </div>
            </Link>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="mt-8 p-4 bg-[#161b22] border border-white/5 rounded-lg">
        <p className="text-xs font-mono text-gray-600">
          {'/* All simulators run deterministic state-machine engines in the browser — no backend calls for simulation logic. */'}
        </p>
      </div>
    </PageWrapper>
  );
}
