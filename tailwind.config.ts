import type { Config } from 'tailwindcss'
import { fontFamily } from 'tailwindcss/defaultTheme'
import animatePlugin from 'tailwindcss-animate'

const config: Config = {
  darkMode: 'class',

  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx}',
  ],

  theme: {
    extend: {
      // ─── Typography ──────────────────────────────────────────────────────────
      fontFamily: {
        // Engineering monospace stack — JetBrains Mono for code, hex, registers
        mono: [
          'var(--font-jetbrains-mono)',
          'JetBrains Mono',
          'Fira Code',
          'Consolas',
          ...fontFamily.mono,
        ],
        // UI & prose sans — IBM Plex Sans for crisp technical readability
        sans: [
          'var(--font-ibm-plex-sans)',
          'IBM Plex Sans',
          'system-ui',
          ...fontFamily.sans,
        ],
      },

      // ─── Color Tokens ─────────────────────────────────────────────────────────
      // All values are CSS variables so they switch between :root / .dark
      colors: {
        // Surface tokens
        surface: {
          base: 'hsl(var(--surface-base) / <alpha-value>)',
          card: 'hsl(var(--surface-card) / <alpha-value>)',
          overlay: 'hsl(var(--surface-overlay) / <alpha-value>)',
          border: 'hsl(var(--surface-border) / <alpha-value>)',
        },

        // CAN Bus state tokens
        can: {
          dominant: 'hsl(var(--can-dominant) / <alpha-value>)',   // amber
          recessive: 'hsl(var(--can-recessive) / <alpha-value>)', // green
          error: 'hsl(var(--can-error) / <alpha-value>)',         // red
          arbitration: 'hsl(var(--can-arbitration) / <alpha-value>)', // orange
          idle: 'hsl(var(--can-idle) / <alpha-value>)',           // slate
        },

        // OSEK task-state tokens
        osek: {
          running: 'hsl(var(--osek-running) / <alpha-value>)',     // cyan
          ready: 'hsl(var(--osek-ready) / <alpha-value>)',         // yellow
          suspended: 'hsl(var(--osek-suspended) / <alpha-value>)', // gray
          waiting: 'hsl(var(--osek-waiting) / <alpha-value>)',     // purple
        },

        // UDS response tokens
        uds: {
          positive: 'hsl(var(--uds-positive) / <alpha-value>)',   // green
          negative: 'hsl(var(--uds-negative) / <alpha-value>)',   // red
          pending: 'hsl(var(--uds-pending) / <alpha-value>)',     // orange
          busy: 'hsl(var(--uds-busy) / <alpha-value>)',           // yellow
        },

        // ISO-TP frame-type tokens
        isotp: {
          sf: 'hsl(var(--isotp-sf) / <alpha-value>)',   // blue   – Single Frame
          ff: 'hsl(var(--isotp-ff) / <alpha-value>)',   // violet – First Frame
          cf: 'hsl(var(--isotp-cf) / <alpha-value>)',   // indigo – Consecutive Frame
          fc: 'hsl(var(--isotp-fc) / <alpha-value>)',   // teal   – Flow Control
        },

        // Generic semantic tokens (shadcn compatible)
        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        primary: {
          DEFAULT: 'hsl(var(--primary) / <alpha-value>)',
          foreground: 'hsl(var(--primary-foreground) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary) / <alpha-value>)',
          foreground: 'hsl(var(--secondary-foreground) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted) / <alpha-value>)',
          foreground: 'hsl(var(--muted-foreground) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent) / <alpha-value>)',
          foreground: 'hsl(var(--accent-foreground) / <alpha-value>)',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive) / <alpha-value>)',
          foreground: 'hsl(var(--destructive-foreground) / <alpha-value>)',
        },
        border: 'hsl(var(--border) / <alpha-value>)',
        input: 'hsl(var(--input) / <alpha-value>)',
        ring: 'hsl(var(--ring) / <alpha-value>)',
        card: {
          DEFAULT: 'hsl(var(--card) / <alpha-value>)',
          foreground: 'hsl(var(--card-foreground) / <alpha-value>)',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover) / <alpha-value>)',
          foreground: 'hsl(var(--popover-foreground) / <alpha-value>)',
        },
      },

      // ─── Custom Spacing ───────────────────────────────────────────────────────
      spacing: {
        // Hex / register viewer cells — fixed 8-char columns
        'hex-cell': '2rem',      // 32 px — one byte cell (0xFF)
        'hex-row': '0.25rem',    // 4  px — inter-row gap in hex dump
        'hex-addr': '5rem',      // 80 px — address column width
        'bit-cell': '1.25rem',   // 20 px — single-bit cell in bit-field viewer
        'panel-gap': '0.75rem',  // 12 px — gap between dashboard panels
      },

      // ─── Border Radius ────────────────────────────────────────────────────────
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },

      // ─── Animations ───────────────────────────────────────────────────────────
      keyframes: {
        // CAN dominant bit pulse — amber glow pumping at bus speed
        'pulse-dominant': {
          '0%, 100%': {
            boxShadow: '0 0 0 0 hsl(var(--can-dominant) / 0.6)',
            backgroundColor: 'hsl(var(--can-dominant) / 1)',
          },
          '50%': {
            boxShadow: '0 0 0 6px hsl(var(--can-dominant) / 0)',
            backgroundColor: 'hsl(var(--can-dominant) / 0.8)',
          },
        },
        // Bit blink — oscilloscope-style 1-bit toggle
        'blink-bit': {
          '0%, 49%': { opacity: '1' },
          '50%, 100%': { opacity: '0.15' },
        },
        // ISO-TP frame slide — new frame slides in from bottom
        'slide-frame': {
          from: { transform: 'translateY(8px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
        // Accordion open/close (shadcn compat)
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        // Protocol-specific
        'pulse-dominant': 'pulse-dominant 1s ease-in-out infinite',
        'blink-bit': 'blink-bit 0.5s step-start infinite',
        'slide-frame': 'slide-frame 0.18s ease-out',
        // shadcn compat
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },

      // ─── Box Shadow ───────────────────────────────────────────────────────────
      boxShadow: {
        'can-glow': '0 0 8px 2px hsl(var(--can-dominant) / 0.4)',
        'osek-glow': '0 0 8px 2px hsl(var(--osek-running) / 0.35)',
        'panel': '0 2px 8px 0 rgba(0,0,0,0.5), inset 0 1px 0 0 rgba(255,255,255,0.03)',
        'hex-hover': '0 0 0 1px hsl(var(--can-dominant) / 0.6)',
      },

      // ─── Typography Scale Override ────────────────────────────────────────────
      fontSize: {
        // Terminal / hex display – fractional sizes for density
        'hex': ['0.6875rem', { lineHeight: '1.2', letterSpacing: '0.08em' }],      // 11px
        'hex-lg': ['0.8125rem', { lineHeight: '1.3', letterSpacing: '0.06em' }],   // 13px
        'addr': ['0.625rem', { lineHeight: '1.1', letterSpacing: '0.12em' }],      // 10px
        'bit': ['0.5625rem', { lineHeight: '1', letterSpacing: '0em' }],           // 9px
      },

      // ─── Grid Template Columns ─────────────────────────────────────────────────
      gridTemplateColumns: {
        // 16-byte hex row: address + 16 hex cells + decoded ASCII
        'hex-row': 'var(--hex-addr-width, 5rem) repeat(16, 2rem) 10rem',
      },
    },
  },

  plugins: [animatePlugin],
}

export default config
