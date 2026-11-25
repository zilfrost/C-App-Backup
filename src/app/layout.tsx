import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans, JetBrains_Mono } from 'next/font/google';
import '../styles/globals.css';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  variable: '--font-ibm-plex-sans',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'AutoEmbedded Workbench',
    template: '%s | AutoEmbedded Workbench',
  },
  description:
    'Automotive embedded systems engineering workbench: STM32F407 C/C++, MISRA C:2012, OSEK/VDX, CAN/J1939, ISO-TP, and UDS diagnostics.',
};

export const viewport: Viewport = {
  themeColor: '#0b0e14',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className={`${ibmPlexSans.variable} ${jetbrainsMono.variable} font-sans antialiased bg-[#0b0e14] text-[#e6edf3] min-h-screen`}
      >
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
            <TopBar />
            <main className="flex-1 overflow-y-auto bg-[#0b0e14]">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
