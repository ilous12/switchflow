import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { SessionBridge } from '../components/session-bridge';

export const metadata: Metadata = { title: 'switchflow' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <SessionBridge />
        {children}
      </body>
    </html>
  );
}
