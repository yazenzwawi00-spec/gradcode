import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, Inter } from 'next/font/google';
import './globals.css';
import RegisterSW from '@/components/ui/RegisterSW';

const plex = IBM_Plex_Sans_Arabic({ subsets: ['arabic', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-plex-arabic', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: 'حفل تخرج ٥٧ · GradCode',
  description: 'رحلة الخريج خطوة بخطوة، دليل الأهالي، ولوحة المنظمين المباشرة',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'تخرج ٥٧', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b1f3a' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${plex.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply night mode before the first paint, so there is no white flash. */}
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('gc-theme');if(t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}" }} />
      </head>
      <body className="min-h-dvh antialiased">{children}<RegisterSW /></body>
    </html>
  );
}
