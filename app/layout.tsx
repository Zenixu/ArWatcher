import type { Metadata } from 'next';
import { MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'ArWatcher — Nonton Bareng & Tandai Momen',
  description:
    'Aplikasi nonton bareng privat berbasis room dengan sinkronisasi host, chat, reaksi, dan penanda momen bertimestamp.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen antialiased selection:bg-amber-400/30 selection:text-amber-100">
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </body>
    </html>
  );
}
