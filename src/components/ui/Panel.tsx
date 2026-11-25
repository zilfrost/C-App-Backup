/**
 * Panel — Dark-Themed Engineering Panel Container
 *
 * Server Component — stateless container. No interactivity.
 *
 * A reusable panel that wraps content areas in the oscilloscope-dark theme.
 * Supports a title bar with optional protocol state badge, an optional
 * scrollable content region, and optional footer.
 *
 * Usage:
 *   <Panel title="CAN Bus Monitor">...</Panel>
 *
 *   <Panel
 *     title="OSEK Scheduler"
 *     badge={<Badge protocol="osek" state="running" showDot />}
 *     scrollable
 *     maxHeight="24rem"
 *   >
 *     ...children...
 *   </Panel>
 *
 *   <Panel title="UDS Service" variant="ghost" noPadding>
 *     ...
 *   </Panel>
 */

import { type ReactNode } from 'react'
import { cn } from '@/lib/cn'

// ─── Props ────────────────────────────────────────────────────────────────────

type PanelVariant =
  | 'default'   // card surface (#161b22) with subtle border
  | 'ghost'     // transparent background — embeds inside other panels
  | 'terminal'  // deep black base (#0d1117) + scanline overlay
  | 'accent'    // amber-tinted left border (CAN dominant panel)
  | 'running'   // cyan-tinted left border (OSEK running panel)

type PanelProps = {
  /** Panel heading displayed in the title bar */
  title: string
  /** Optional badge/tag rendered after the title (e.g. <Badge protocol="osek" state="running" />) */
  badge?: ReactNode
  /** Additional elements in the title bar right side (e.g. toolbar icons) */
  titleAction?: ReactNode
  /** Panel body content */
  children?: ReactNode
  /** Footer content (rendered below body, never scrolled away) */
  footer?: ReactNode
  /** Enable vertical scrolling on the content area */
  scrollable?: boolean
  /** Maximum height of the scrollable content area (CSS value) */
  maxHeight?: string
  /** Panel visual variant */
  variant?: PanelVariant
  /** Remove padding from the content area (useful for tables/hex grids) */
  noPadding?: boolean
  /** Additional classes on the outer container */
  className?: string
  /** Additional classes on the content area */
  contentClassName?: string
  /** HTML id for accessibility */
  id?: string
  /** aria-label override (falls back to title) */
  'aria-label'?: string
}

// ─── Variant Styles ───────────────────────────────────────────────────────────

const OUTER_VARIANT_CLASSES: Record<PanelVariant, string> = {
  default:  'bg-card border border-border',
  ghost:    'bg-transparent border border-border/40',
  terminal: 'bg-background border border-border relative scanline',
  accent:   'bg-card border border-border border-l-2 border-l-can-dominant',
  running:  'bg-card border border-border border-l-2 border-l-osek-running',
}

const TITLE_VARIANT_CLASSES: Record<PanelVariant, string> = {
  default:  'border-b border-border bg-muted/40',
  ghost:    'border-b border-border/40',
  terminal: 'border-b border-border bg-muted/20',
  accent:   'border-b border-border bg-can-dominant/5',
  running:  'border-b border-border bg-osek-running/5',
}

const TITLE_TEXT_VARIANT_CLASSES: Record<PanelVariant, string> = {
  default:  'text-foreground/80',
  ghost:    'text-muted-foreground',
  terminal: 'text-foreground/70',
  accent:   'text-can-dominant',
  running:  'text-osek-running',
}

// ─── Component ───────────────────────────────────────────────────────────────

export function Panel({
  title,
  badge,
  titleAction,
  children,
  footer,
  scrollable = false,
  maxHeight = '24rem',
  variant = 'default',
  noPadding = false,
  className,
  contentClassName,
  id,
  'aria-label': ariaLabel,
}: PanelProps) {
  const panelId = id ?? `panel-${title.toLowerCase().replace(/\s+/g, '-')}`
  const headingId = `${panelId}-heading`

  return (
    <section
      id={panelId}
      aria-labelledby={headingId}
      aria-label={ariaLabel}
      className={cn(
        // Layout
        'flex flex-col',
        // Shape
        'rounded-md overflow-hidden',
        // Shadow — engineering tool depth
        'shadow-panel',
        // Variant surface
        OUTER_VARIANT_CLASSES[variant],
        className,
      )}
    >
      {/* ── Title Bar ──────────────────────────────────────────────────────── */}
      <div
        className={cn(
          'flex items-center justify-between gap-2',
          'px-3 py-1.5 shrink-0',
          TITLE_VARIANT_CLASSES[variant],
        )}
      >
        {/* Left: title + badge */}
        <div className="flex items-center gap-2 min-w-0">
          {/* Panel indicator dot */}
          <span
            aria-hidden="true"
            className={cn(
              'shrink-0 w-1.5 h-1.5 rounded-full',
              variant === 'accent'  ? 'bg-can-dominant'  :
              variant === 'running' ? 'bg-osek-running'  :
              variant === 'terminal'? 'bg-muted-foreground/40' :
              'bg-muted-foreground/30',
            )}
          />

          <h2
            id={headingId}
            className={cn(
              'font-sans text-xs font-semibold uppercase tracking-widest truncate',
              TITLE_TEXT_VARIANT_CLASSES[variant],
            )}
          >
            {title}
          </h2>

          {badge && (
            <div className="shrink-0">
              {badge}
            </div>
          )}
        </div>

        {/* Right: action area */}
        {titleAction && (
          <div className="flex items-center gap-1 shrink-0 text-muted-foreground">
            {titleAction}
          </div>
        )}
      </div>

      {/* ── Content Area ───────────────────────────────────────────────────── */}
      <div
        className={cn(
          'flex-1 min-h-0',
          scrollable && 'overflow-y-auto',
          !noPadding && 'p-3',
          contentClassName,
        )}
        style={scrollable ? { maxHeight } : undefined}
      >
        {children}
      </div>

      {/* ── Footer (optional, sticky below scroll) ─────────────────────────── */}
      {footer && (
        <div
          className={cn(
            'shrink-0 px-3 py-1.5',
            'border-t border-border',
            'bg-muted/20',
            'text-xs text-muted-foreground',
          )}
        >
          {footer}
        </div>
      )}
    </section>
  )
}

// ─── Panel Grid Helper ────────────────────────────────────────────────────────

type PanelGridProps = {
  children: ReactNode
  columns?: 1 | 2 | 3 | 4
  className?: string
}

/** Responsive grid wrapper for dashboard panel layouts */
export function PanelGrid({ children, columns = 2, className }: PanelGridProps) {
  const colClass = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4',
  }[columns]

  return (
    <div
      className={cn(
        'grid gap-panel-gap',
        colClass,
        className,
      )}
    >
      {children}
    </div>
  )
}
