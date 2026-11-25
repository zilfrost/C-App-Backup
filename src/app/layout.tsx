import type { Metadata } from 'next';
import { JetBrains_Mono } from 'next/font/google';
import '../styles/globals.css';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'AutoEmbedded Academy',
    template: '%s | AutoEmbedded Academy',
  },
  description:
    'Master automotive embedded software: OSEK/VDX, AUTOSAR, CAN, ISO-TP, UDS, and Cortex-M systems through interactive lessons and real-time simulators.',
  keywords: [
    'OSEK',
    'AUTOSAR',
    'CAN bus',
    'ISO-TP',
    'UDS',
    'automotive embedded',
    'Cortex-M',
    'MISRA C',
    'ISO 26262',
  ],
  authors: [{ name: 'AutoEmbedded Academy' }],
  creator: 'AutoEmbedded Academy',
  themeColor: '#0d1117',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${jetbrainsMono.variable} font-mono antialiased bg-[#0d1117] text-gray-100 min-h-screen`}
      >
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          <div className="flex flex-col flex-1 overflow-hidden">
            <TopBar />
            <main className="flex-1 overflow-y-auto bg-[#0d1117]">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
