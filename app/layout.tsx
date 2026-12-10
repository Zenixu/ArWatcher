import type { Metadata } from 'next';
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import { MotionConfig } from 'motion/react';
import type { CSSProperties } from 'react';
import type { ReactNode } from 'react';
import './globals.css';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  weight: ['400', '500', '600', '700'],
});
const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['400', '500', '600', '700', '800'],
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'ArWatcher',
  description:
    'Aplikasi nonton bareng privat berbasis room dengan sinkronisasi host, chat, reaksi, dan penanda momen bertimestamp.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="id"
      data-theme="dark"
      data-reduce-motion="false"
      className={`${instrumentSans.variable} ${bricolageGrotesque.variable} ${jetBrainsMono.variable}`}
      style={{ fontSize: '100%', '--subtitle-size': '18px' } as CSSProperties}
      suppressHydrationWarning
    >
      <head>
        <script
          type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=JSON.parse(localStorage.getItem('arwatcher-preferences')||'null');if(p){document.documentElement.style.fontSize=p.textScale+'%';document.documentElement.dataset.reduceMotion=String(!!p.reduceMotion);document.documentElement.dataset.theme=p.theme==='light'?'light':'dark';document.documentElement.style.setProperty('--subtitle-size',p.subtitleSize+'px')}}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-[#E5322D]/30 selection:text-white">
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </body>
    </html>
  );
}
