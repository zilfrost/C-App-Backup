/**
 * Badge — Protocol State Badge Component
 *
 * Server Component (no interactivity needed).
 * Renders a compact protocol-state pill for CAN, OSEK, UDS, and ISO-TP states.
 *
 * Usage:
 *   <Badge protocol="can" state="dominant" />
 *   <Badge protocol="osek" state="running" showDot />
 *   <Badge protocol="isotp" state="ff" size="lg" />
 */

import { cn } from '@/lib/cn'
import {
  CAN_STATE_TOKENS,
  OSEK_STATE_TOKENS,
  UDS_STATE_TOKENS,
  ISOTP_FRAME_TOKENS,
  type CanState,
  type OsekState,
  type UdsState,
  type IsotpFrameType,
} from '@/lib/designTokens'

// ─── Variant Discriminated Union ─────────────────────────────────────────────

type CanBadgeProps = {
  protocol: 'can'
  state: CanState
}
type OsekBadgeProps = {
  protocol: 'osek'
  state: OsekState
}
type UdsBadgeProps = {
  protocol: 'uds'
  state: UdsState
}
type IsotpBadgeProps = {
  protocol: 'isotp'
  state: IsotpFrameType
}

type BadgeVariant = CanBadgeProps | OsekBadgeProps | UdsBadgeProps | IsotpBadgeProps

type BadgeProps = BadgeVariant & {
  /** Show a small circular status dot before the label */
  showDot?: boolean
  /** Badge size */
  size?: 'sm' | 'md' | 'lg'
  /** Override the display label (default: token label) */
  label?: string
  /** Additional class names */
  className?: string
}

// ─── Token Resolver ───────────────────────────────────────────────────────────

function resolveTokens(variant: BadgeVariant) {
  switch (variant.protocol) {
    case 'can':
      return CAN_STATE_TOKENS[variant.state]
    case 'osek':
      return OSEK_STATE_TOKENS[variant.state]
    case 'uds':
      return UDS_STATE_TOKENS[variant.state]
    case 'isotp':
      return ISOTP_FRAME_TOKENS[variant.state]
  }
}

// ─── Protocol Prefix Labels ──────────────────────────────────────────────────

const PROTOCOL_PREFIX: Record<string, string> = {
  can: 'CAN',
  osek: 'OSEK',
  uds: 'UDS',
  isotp: 'ISO-TP',
}

// ─── Size Variants ───────────────────────────────────────────────────────────

const SIZE_CLASSES = {
  sm: 'text-[0.625rem] px-1 py-px gap-0.5 leading-none',
  md: 'text-xs px-1.5 py-0.5 gap-1',
  lg: 'text-sm px-2 py-1 gap-1',
} as const

// ─── Component ───────────────────────────────────────────────────────────────

export function Badge({
  showDot = false,
  size = 'md',
  label: labelOverride,
  className,
  ...variant
}: BadgeProps) {
  const tokens = resolveTokens(variant)
  const prefix = PROTOCOL_PREFIX[variant.protocol] ?? variant.protocol.toUpperCase()
  const displayLabel = labelOverride ?? tokens.label
  const hasAnimation = 'animation' in tokens && tokens.animation

  return (
    <span
      role="status"
      aria-label={`${prefix} state: ${displayLabel}`}
      className={cn(
        // Base badge shape
        'inline-flex items-center font-mono font-semibold rounded',
        'border select-none whitespace-nowrap',
        // Size
        SIZE_CLASSES[size],
        // Protocol-specific color tokens
        tokens.bgMuted,
        tokens.text,
        tokens.border,
        className,
      )}
    >
      {/* Status dot — same color as text, animated if token specifies */}
      {showDot && (
        <span
          aria-hidden="true"
          className={cn(
            'shrink-0 rounded-full',
            size === 'sm' ? 'w-1 h-1' : size === 'lg' ? 'w-2.5 h-2.5' : 'w-1.5 h-1.5',
            tokens.bg,
            hasAnimation ? hasAnimation : '',
          )}
        />
      )}

      {/* Protocol prefix — dimmed */}
      <span className="opacity-50 tracking-tight">{prefix}/</span>

      {/* State label */}
      <span className="tracking-wide">{displayLabel}</span>
    </span>
  )
}

// ─── Convenience wrappers ─────────────────────────────────────────────────────

type Omit3<T, K extends keyof T> = Omit<T, K>

export function CanBadge(props: Omit3<BadgeProps, 'protocol'> & { state: CanState }) {
  return <Badge protocol="can" {...props} />
}

export function OsekBadge(props: Omit3<BadgeProps, 'protocol'> & { state: OsekState }) {
  return <Badge protocol="osek" {...props} />
}

export function UdsBadge(props: Omit3<BadgeProps, 'protocol'> & { state: UdsState }) {
  return <Badge protocol="uds" {...props} />
}

export function IsotpBadge(props: Omit3<BadgeProps, 'protocol'> & { state: IsotpFrameType }) {
  return <Badge protocol="isotp" {...props} />
}
