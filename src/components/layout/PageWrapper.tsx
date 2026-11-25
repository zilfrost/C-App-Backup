interface PageWrapperProps {
  children: React.ReactNode;
  /** Tailwind max-width suffix: 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'full'. Default: '5xl' */
  maxWidth?: 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | 'full';
  /** Additional Tailwind classes */
  className?: string;
}

const MAX_WIDTH_CLASSES: Record<string, string> = {
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  '5xl': 'max-w-5xl',
  '6xl': 'max-w-6xl',
  '7xl': 'max-w-7xl',
  full: 'max-w-full',
};

/**
 * PageWrapper — Server Component.
 * Provides consistent horizontal padding, max-width centering, and
 * vertical padding for all page content areas.
 */
export function PageWrapper({
  children,
  maxWidth = '5xl',
  className = '',
}: PageWrapperProps) {
  const mwClass = MAX_WIDTH_CLASSES[maxWidth] || 'max-w-5xl';

  return (
    <div className={`w-full ${mwClass} mx-auto px-4 sm:px-6 py-6 ${className}`}>
      {children}
    </div>
  );
}
