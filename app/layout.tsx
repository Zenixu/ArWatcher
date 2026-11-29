import type { Metadata } from 'next';
import { MotionConfig } from 'motion/react';
import type { CSSProperties } from 'react';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'ArWatcher — Nonton Bareng & Tandai Momen',
  description:
    'Aplikasi nonton bareng privat berbasis room dengan sinkronisasi host, chat, reaksi, dan penanda momen bertimestamp.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      data-reduce-motion="false"
      style={{ fontSize: '100%', '--subtitle-size': '18px' } as CSSProperties}
      suppressHydrationWarning
    >
      <head>
        <script
          type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=JSON.parse(localStorage.getItem('arwatcher-preferences')||'null');if(p){document.documentElement.style.fontSize=p.textScale+'%';document.documentElement.dataset.reduceMotion=String(!!p.reduceMotion);document.documentElement.style.setProperty('--subtitle-size',p.subtitleSize+'px')}}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-amber-400/30 selection:text-amber-100">
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </body>
    </html>
  );
}
