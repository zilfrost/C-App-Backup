/**
 * Design Tokens — Automotive Embedded Learning App
 *
 * Single source of truth for all protocol-specific color tokens,
 * spacing constants, and state→class mappings used in React components.
 *
 * Rules:
 *  - Colors reference CSS custom properties via Tailwind class names.
 *  - Raw hex values are listed as documentation only; use Tailwind classes
 *    or CSS variables in components (never hardcode hex in JSX).
 *  - All token objects are `as const` for type-safe lookup patterns.
 */

// ─── Raw Hex Reference (documentation / canvas rendering) ───────────────────
// These are the actual hex values behind the CSS variables in globals.css.
// Use ONLY in canvas/WebGL contexts where CSS variables cannot reach.

export const RAW_HEX = {
  // Surfaces
  surfaceBase: '#0d1117',
  surfaceCard: '#161b22',
  surfaceOverlay: '#1c2128',
  surfaceBorder: '#30363d',

  // CAN
  canDominant: '#f59e0b',
  canRecessive: '#22c55e',
  canError: '#ef4444',
  canArbitration: '#f97316',
  canIdle: '#64748b',

  // OSEK
  osekRunning: '#06b6d4',
  osekReady: '#eab308',
  osekSuspended: '#64748b',
  osekWaiting: '#a855f7',

  // UDS
  udsPositive: '#22c55e',
  udsNegative: '#ef4444',
  udsPending: '#f97316',
  udsBusy: '#eab308',

  // ISO-TP
  isotpSf: '#60a5fa',
  isotpFf: '#a78bfa',
  isotpCf: '#818cf8',
  isotpFc: '#2dd4bf',
} as const

// ─── Tailwind Class Maps ─────────────────────────────────────────────────────
// Use these in React components: className={TOKENS.can.state[state].text}

/** CAN bus state → Tailwind class set */
export const CAN_STATE_TOKENS = {
  dominant: {
    text: 'text-can-dominant',
    bg: 'bg-can-dominant',
    bgMuted: 'bg-can-dominant/15',
    border: 'border-can-dominant/40',
    ring: 'ring-can-dominant',
    glow: 'shadow-can-glow',
    animation: 'animate-pulse-dominant',
    label: 'Dominant',
  },
  recessive: {
    text: 'text-can-recessive',
    bg: 'bg-can-recessive',
    bgMuted: 'bg-can-recessive/15',
    border: 'border-can-recessive/40',
    ring: 'ring-can-recessive',
    glow: '',
    animation: '',
    label: 'Recessive',
  },
  error: {
    text: 'text-can-error',
    bg: 'bg-can-error',
    bgMuted: 'bg-can-error/15',
    border: 'border-can-error/40',
    ring: 'ring-can-error',
    glow: '',
    animation: 'animate-blink-bit',
    label: 'Error',
  },
  arbitration: {
    text: 'text-can-arbitration',
    bg: 'bg-can-arbitration',
    bgMuted: 'bg-can-arbitration/15',
    border: 'border-can-arbitration/40',
    ring: 'ring-can-arbitration',
    glow: '',
    animation: '',
    label: 'Arbitration',
  },
  idle: {
    text: 'text-can-idle',
    bg: 'bg-can-idle',
    bgMuted: 'bg-can-idle/15',
    border: 'border-can-idle/40',
    ring: 'ring-can-idle',
    glow: '',
    animation: '',
    label: 'Idle',
  },
} as const

export type CanState = keyof typeof CAN_STATE_TOKENS

/** OSEK task state → Tailwind class set */
export const OSEK_STATE_TOKENS = {
  running: {
    text: 'text-osek-running',
    bg: 'bg-osek-running',
    bgMuted: 'bg-osek-running/15',
    border: 'border-osek-running/40',
    ring: 'ring-osek-running',
    glow: 'shadow-osek-glow',
    animation: '',
    label: 'RUNNING',
  },
  ready: {
    text: 'text-osek-ready',
    bg: 'bg-osek-ready',
    bgMuted: 'bg-osek-ready/15',
    border: 'border-osek-ready/40',
    ring: 'ring-osek-ready',
    glow: '',
    animation: '',
    label: 'READY',
  },
  suspended: {
    text: 'text-osek-suspended',
    bg: 'bg-osek-suspended',
    bgMuted: 'bg-osek-suspended/15',
    border: 'border-osek-suspended/40',
    ring: 'ring-osek-suspended',
    glow: '',
    animation: '',
    label: 'SUSPENDED',
  },
  waiting: {
    text: 'text-osek-waiting',
    bg: 'bg-osek-waiting',
    bgMuted: 'bg-osek-waiting/15',
    border: 'border-osek-waiting/40',
    ring: 'ring-osek-waiting',
    glow: '',
    animation: '',
    label: 'WAITING',
  },
} as const

export type OsekState = keyof typeof OSEK_STATE_TOKENS

/** UDS response state → Tailwind class set */
export const UDS_STATE_TOKENS = {
  positive: {
    text: 'text-uds-positive',
    bg: 'bg-uds-positive',
    bgMuted: 'bg-uds-positive/15',
    border: 'border-uds-positive/40',
    ring: 'ring-uds-positive',
    label: 'Positive',
    nrcCode: null,
  },
  negative: {
    text: 'text-uds-negative',
    bg: 'bg-uds-negative',
    bgMuted: 'bg-uds-negative/15',
    border: 'border-uds-negative/40',
    ring: 'ring-uds-negative',
    label: 'Negative',
    nrcCode: '0x7F',
  },
  pending: {
    text: 'text-uds-pending',
    bg: 'bg-uds-pending',
    bgMuted: 'bg-uds-pending/15',
    border: 'border-uds-pending/40',
    ring: 'ring-uds-pending',
    label: 'Pending',
    nrcCode: '0x78',
  },
  busy: {
    text: 'text-uds-busy',
    bg: 'bg-uds-busy',
    bgMuted: 'bg-uds-busy/15',
    border: 'border-uds-busy/40',
    ring: 'ring-uds-busy',
    label: 'Busy',
    nrcCode: '0x21',
  },
} as const

export type UdsState = keyof typeof UDS_STATE_TOKENS

/** ISO-TP frame type → Tailwind class set */
export const ISOTP_FRAME_TOKENS = {
  sf: {
    text: 'text-isotp-sf',
    bg: 'bg-isotp-sf',
    bgMuted: 'bg-isotp-sf/15',
    border: 'border-isotp-sf/40',
    ring: 'ring-isotp-sf',
    animation: 'animate-slide-frame',
    label: 'SF',
    description: 'Single Frame',
    nibble: 0x0,
  },
  ff: {
    text: 'text-isotp-ff',
    bg: 'bg-isotp-ff',
    bgMuted: 'bg-isotp-ff/15',
    border: 'border-isotp-ff/40',
    ring: 'ring-isotp-ff',
    animation: 'animate-slide-frame',
    label: 'FF',
    description: 'First Frame',
    nibble: 0x1,
  },
  cf: {
    text: 'text-isotp-cf',
    bg: 'bg-isotp-cf',
    bgMuted: 'bg-isotp-cf/15',
    border: 'border-isotp-cf/40',
    ring: 'ring-isotp-cf',
    animation: 'animate-slide-frame',
    label: 'CF',
    description: 'Consecutive Frame',
    nibble: 0x2,
  },
  fc: {
    text: 'text-isotp-fc',
    bg: 'bg-isotp-fc',
    bgMuted: 'bg-isotp-fc/15',
    border: 'border-isotp-fc/40',
    ring: 'ring-isotp-fc',
    animation: '',
    label: 'FC',
    description: 'Flow Control',
    nibble: 0x3,
  },
} as const

export type IsotpFrameType = keyof typeof ISOTP_FRAME_TOKENS

// ─── Spacing Constants ───────────────────────────────────────────────────────

export const SPACING = {
  hexCell: '2rem',       // w-hex-cell: single byte cell width
  hexRow: '0.25rem',     // gap-hex-row: inter-row gap in hex dump
  hexAddr: '5rem',       // w-hex-addr: address column width
  bitCell: '1.25rem',    // w-bit-cell: single bit display
  panelGap: '0.75rem',   // gap-panel-gap: dashboard panel gap
} as const

// ─── Protocol State → Color Map (for canvas/charting) ───────────────────────

export const PROTOCOL_CANVAS_COLORS = {
  can: {
    dominant: RAW_HEX.canDominant,
    recessive: RAW_HEX.canRecessive,
    error: RAW_HEX.canError,
    arbitration: RAW_HEX.canArbitration,
    idle: RAW_HEX.canIdle,
  },
  osek: {
    running: RAW_HEX.osekRunning,
    ready: RAW_HEX.osekReady,
    suspended: RAW_HEX.osekSuspended,
    waiting: RAW_HEX.osekWaiting,
  },
  uds: {
    positive: RAW_HEX.udsPositive,
    negative: RAW_HEX.udsNegative,
    pending: RAW_HEX.udsPending,
    busy: RAW_HEX.udsBusy,
  },
  isotp: {
    sf: RAW_HEX.isotpSf,
    ff: RAW_HEX.isotpFf,
    cf: RAW_HEX.isotpCf,
    fc: RAW_HEX.isotpFc,
  },
} as const

// ─── Composite Token Type ────────────────────────────────────────────────────

export type ProtocolTokenMap =
  | { protocol: 'can'; state: CanState }
  | { protocol: 'osek'; state: OsekState }
  | { protocol: 'uds'; state: UdsState }
  | { protocol: 'isotp'; state: IsotpFrameType }

/**
 * Look up the Tailwind token set for any protocol+state combination.
 * Returns bgMuted, text, border suitable for badge/chip rendering.
 */
export function getProtocolTokens(map: ProtocolTokenMap) {
  switch (map.protocol) {
    case 'can':
      return CAN_STATE_TOKENS[map.state]
    case 'osek':
      return OSEK_STATE_TOKENS[map.state]
    case 'uds':
      return UDS_STATE_TOKENS[map.state]
    case 'isotp':
      return ISOTP_FRAME_TOKENS[map.state]
  }
}
