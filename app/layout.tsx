import HeadingSpacing from '@/components/HeadingSpacing';
import ClockBar from '@/components/ClockBar';
import { Suspense } from 'react';
import NavProgress from '@/components/NavProgress';
import type { Metadata, Viewport } from 'next';
import BadgeToast from '@/components/BadgeToast';
import { SwRegister } from '@/components/PwaClient';
import { SiteFooterAuto, SiteHeaderAuto } from '@/components/SiteChrome';
import WelcomePopup from '@/components/WelcomePopup';
import './globals.css';

const SITE_DESC = 'নাগরিক নিরাপত্তা ও সমস্যা রিপোর্টিং অ্যাপ — রিপোর্ট করুন, SOS পাঠান, এলাকার খবর জানুন।';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://jonotarkotha.vercel.app'),
  title: 'জনতার কথা — ময়মনসিংহ',
  description: SITE_DESC,
  // Link previews (Messenger, WhatsApp, Facebook, Telegram …)
  openGraph: {
    type: 'website',
    siteName: 'জনতার কথা',
    locale: 'bn_BD',
    title: 'জনতার কথা — ময়মনসিংহ',
    description: SITE_DESC,
    images: [{ url: '/og-site.jpg', width: 1200, height: 630, alt: 'জনতার কথা — ময়মনসিংহ' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'জনতার কথা — ময়মনসিংহ',
    description: SITE_DESC,
    images: ['/og-site.jpg'],
  },
  manifest: '/manifest.json',
  icons: {
    // the admin can replace the favicon (সেটিংস → লোগো ও ফেভিকন); the route serves the built-in one until then
    icon: [{ url: '/api/brand/favicon' }],
    shortcut: [{ url: '/favicon.ico' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'জনতার কথা',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#161D2E',
};

/**
 * Phase 21 — pre-paint theme bootstrap: reads the saved theme (jk-theme,
 * default dark) and sets .dark on <html> BEFORE first paint, so there is
 * no flash of the wrong theme. suppressHydrationWarning on <html> because
 * the class is applied before React hydrates.
 */
const THEME_BOOTSTRAP = `(function(){try{var h=localStorage.getItem('jk_head_lh');if(h&&+h>=1&&+h<=1.6)document.documentElement.style.setProperty('--head-lh',h);var o=localStorage.getItem('jk_orbit_s');if(o&&+o>=5&&+o<=120)document.documentElement.style.setProperty('--orbit-s',o+'s')}catch(e){}try{var p=location.pathname;if(p==='/login'||p==='/admin'||p.indexOf('/admin/')===0){document.documentElement.classList.remove('dark');return}var c={};try{c=JSON.parse(localStorage.getItem('jk_theme_cfg')||'{}')}catch(e){}var d=c.d==='light'||c.d==='system'?c.d:'dark';var sw=c.s!=='0';if(!sw)document.documentElement.setAttribute('data-theme-lock','1');var t=sw?localStorage.getItem('jk-theme'):null;var dark=t==='light'?false:t==='dark'?true:d==='light'?false:d==='system'?!window.matchMedia('(prefers-color-scheme: light)').matches:true;document.documentElement.classList.toggle('dark',dark)}catch(e){document.documentElement.classList.add('dark')}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body>
        {/* Top loading bar on page changes (useSearchParams needs Suspense). */}
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <SwRegister />
        <HeadingSpacing />
        <ClockBar />
        <WelcomePopup />
        <BadgeToast />
        {/* Phase 21d — desktop sidebar removed; its nav moved into the
            floating header pill. Mobile (<lg): the original phone-width
            column, unchanged. Desktop (lg+): wide content column. */}
        <div className="mx-auto min-h-dvh w-full max-w-md bg-cream shadow-[0_0_40px_rgba(0,0,0,0.06)] lg:max-w-none lg:shadow-none">
          {/* Phase 29 — inner pages get the shared header, background orbs and
              footer here (SiteChrome decides by route). */}
          <div className="relative isolate mx-auto w-full min-w-0 max-w-md flex-1 lg:max-w-7xl">
            <SiteHeaderAuto />
            {children}
            <SiteFooterAuto />
          </div>
        </div>
      </body>
    </html>
  );
}
