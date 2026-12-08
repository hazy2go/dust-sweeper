import type { Metadata, Viewport } from 'next';
import { Archivo, Martian_Mono } from 'next/font/google';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });
const martian = Martian_Mono({ subsets: ['latin'], axes: ['wdth'], variable: '--font-martian', display: 'swap' });

const SITE = 'https://just-sweep-it-app.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'Just Sweep It: every chain, one deposit', template: '%s · Just Sweep It' },
  description:
    'Find the forgotten balances on every network SODAX swaps on, and sweep them into one token on one network. Honest fee math before every signature.',
  applicationName: 'Just Sweep It',
  openGraph: {
    title: 'Just Sweep It',
    description: 'Every chain you touched. One deposit. Built on the SODAX API.',
    url: SITE,
    siteName: 'Just Sweep It',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: 'Just Sweep It', description: 'Every chain you touched. One deposit.' },
};

export const viewport: Viewport = {
  themeColor: '#f2dc5d',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${martian.variable}`}>
      <body>{children}</body>
    </html>
  );
}
