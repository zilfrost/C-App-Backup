/**
 * HexCell — Single Hex Byte Display Component
 *
 * Server Component — no interactivity needed unless `onClick` is passed,
 * in which case the parent must mark 'use client'.
 *
 * Renders a single byte value in `0xFF` notation using monospace font,
 * designed for 16-byte hex dump rows.
 *
 * Usage:
 *   <HexCell value={0x2A} />
 *   <HexCell value={0xFF} highlight />
 *   <HexCell value={0x00} dim />
 *   <HexCell value={0x1B} changed prevValue={0x00} />
 *   <HexCell address={0x0010} isAddress />
 */

import { cn } from '@/lib/cn'

// ─── Props ────────────────────────────────────────────────────────────────────

type HexCellProps = {
  /** Byte value 0–255. Ignored when isAddress is true. */
  value?: number
  /** Address offset for the address column cell. */
  address?: number
  /** Render as the address column prefix (left-justified, dimmer) */
  isAddress?: boolean
  /** Highlight this cell (CAN dominant amber glow) */
  highlight?: boolean
  /** Mark as changed (amber underline + previous value tooltip) */
  changed?: boolean
  /** Previous value before the change (shown in title tooltip) */
  prevValue?: number
  /** Dim this cell — typically for null bytes 0x00 or padding */
  dim?: boolean
  /** Cell represents a selected/active region */
  selected?: boolean
  /** Protocol-specific color overlay variant */
  colorVariant?: 'can-dominant' | 'can-error' | 'osek-running' | 'uds-positive' | 'uds-negative' | 'isotp-sf' | 'isotp-ff' | 'isotp-cf' | 'isotp-fc'
  /** Additional class names */
  className?: string
  /** aria-label override */
  'aria-label'?: string
}

// ─── Color Variant Map ────────────────────────────────────────────────────────

const COLOR_VARIANT_CLASSES: Record<NonNullable<HexCellProps['colorVariant']>, string> = {
  'can-dominant': 'text-can-dominant bg-can-dominant/10 border-can-dominant/30',
  'can-error':    'text-can-error    bg-can-error/10    border-can-error/30',
  'osek-running': 'text-osek-running bg-osek-running/10 border-osek-running/30',
  'uds-positive': 'text-uds-positive bg-uds-positive/10 border-uds-positive/30',
  'uds-negative': 'text-uds-negative bg-uds-negative/10 border-uds-negative/30',
  'isotp-sf':     'text-isotp-sf     bg-isotp-sf/10     border-isotp-sf/30',
  'isotp-ff':     'text-isotp-ff     bg-isotp-ff/10     border-isotp-ff/30',
  'isotp-cf':     'text-isotp-cf     bg-isotp-cf/10     border-isotp-cf/30',
  'isotp-fc':     'text-isotp-fc     bg-isotp-fc/10     border-isotp-fc/30',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Format a byte value as 2-digit uppercase hex string */
function toHex(n: number): string {
  return n.toString(16).toUpperCase().padStart(2, '0')
}

/** Format an address as 4-digit hex (e.g. 0x0010) */
function toAddrHex(n: number): string {
  return n.toString(16).toUpperCase().padStart(4, '0')
}

// ─── Component ───────────────────────────────────────────────────────────────

export function HexCell({
  value,
  address,
  isAddress = false,
  highlight = false,
  changed = false,
  prevValue,
  dim = false,
  selected = false,
  colorVariant,
  className,
  'aria-label': ariaLabel,
}: HexCellProps) {
  // ── Address cell rendering ─────────────────────────────────────────────────
  if (isAddress) {
    const addrStr = address !== undefined ? toAddrHex(address) : '????'
    return (
      <span
        role="rowheader"
        aria-label={ariaLabel ?? `Address 0x${addrStr}`}
        className={cn(
          // Layout
          'inline-flex items-center justify-start',
          'w-hex-addr h-hex-cell pr-2',
          // Typography
          'font-mono text-addr tabular',
          // Colors — address column is always dimmer
          'text-muted-foreground',
          // Interaction prevention
          'select-none',
          className,
        )}
      >
        <span className="opacity-40 mr-0.5">0x</span>
        <span>{addrStr}</span>
      </span>
    )
  }

  // ── Byte cell rendering ────────────────────────────────────────────────────
  const byteVal = value ?? 0
  const hexStr = toHex(byteVal)
  const isNull = byteVal === 0x00
  const tooltipTitle = changed && prevValue !== undefined
    ? `Changed: 0x${toHex(prevValue)} → 0x${hexStr}`
    : `0x${hexStr} (${byteVal})`

  return (
    <span
      role="cell"
      aria-label={ariaLabel ?? `Byte 0x${hexStr}`}
      title={tooltipTitle}
      data-value={byteVal}
      data-changed={changed || undefined}
      data-selected={selected || undefined}
      className={cn(
        // Layout — fixed width for hex dump alignment
        'inline-flex items-center justify-center',
        'w-hex-cell h-hex-cell',
        // Typography
        'font-mono text-hex tabular',
        // Base dark surface
        'rounded-sm border',
        'bg-muted/40 border-transparent',
        // Default text color
        'text-foreground',

        // ── State variants ──────────────────────────────────────────────────
        // Null byte — heavily dimmed
        isNull && !colorVariant && 'text-muted-foreground/30',

        // Dim override (non-null but intentionally de-emphasized)
        dim && !colorVariant && !isNull && 'text-muted-foreground/60',

        // Protocol color overlay
        colorVariant && COLOR_VARIANT_CLASSES[colorVariant],

        // Highlight — amber glow (CAN dominant / changed region)
        highlight && [
          'text-can-dominant',
          'bg-can-dominant/15',
          'border-can-dominant/40',
          'shadow-hex-hover',
        ],

        // Changed — amber underline decoration
        changed && [
          'underline decoration-can-dominant decoration-2 underline-offset-2',
          !highlight && 'text-can-dominant/90',
        ],

        // Selected — solid ring
        selected && [
          'ring-1 ring-primary ring-offset-1 ring-offset-background',
          'bg-primary/10',
        ],

        className,
      )}
    >
      {hexStr}
    </span>
  )
}

// ─── ASCII Cell (companion component for hex dump ASCII column) ───────────────

type AsciiCellProps = {
  /** Byte value 0–255 */
  value: number
  /** Whether this byte is in the highlighted/changed range */
  highlight?: boolean
  className?: string
}

/** Renders the printable ASCII character for a byte, or '.' for non-printable */
export function AsciiCell({ value, highlight = false, className }: AsciiCellProps) {
  const isPrintable = value >= 0x20 && value <= 0x7e
  const char = isPrintable ? String.fromCharCode(value) : '.'

  return (
    <span
      aria-hidden="true"  // ASCII column is decorative; screen readers see the hex
      className={cn(
        'inline-flex items-center justify-center',
        'w-3 h-hex-cell',
        'font-mono text-bit tabular select-none',
        isPrintable
          ? highlight
            ? 'text-can-dominant'
            : 'text-foreground/70'
          : 'text-muted-foreground/25',
        className,
      )}
    >
      {char}
    </span>
  )
}
