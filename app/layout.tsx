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
  icons: { icon: [{ url: '/favicon.ico', sizes: 'any' }, { url: '/icon-192.png', type: 'image/png' }], apple: '/icon-192.png' },
  // Link preview when the site is shared on WhatsApp, X, etc.
  metadataBase: new URL(process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')),
  openGraph: { title: 'حفل تخرج ٥٧ · KFUPM', description: 'رحلة الخريج خطوة بخطوة، دليل الأهالي، والاستاد ثلاثي الأبعاد', images: [{ url: '/og.png', width: 1200, height: 630 }], locale: 'ar_SA', type: 'website' },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  appleWebApp: { capable: true, title: 'تخرج ٥٧', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#053d22' };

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
