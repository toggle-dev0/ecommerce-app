import type { Metadata } from 'next';
import { Cormorant_Garamond, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { StoreProvider } from '@/components/StoreProvider';
import { getStoreSettings } from '@/lib/store-data';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Kora Botanicals — Botanical Apothecary Skincare',
  description:
    'Botanical apothecary skincare formulations crafted for radiant barrier health. Cleansers, serums, creams, and lotions with verified reviews and Paystack checkout.',
  openGraph: {
    title: 'Kora Botanicals — Botanical Apothecary Skincare',
    description:
      'Botanical apothecary skincare formulations crafted for radiant barrier health.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getStoreSettings();

  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#F9F8F5] text-[#1C241E]">
        <StoreProvider initialSettings={settings}>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
        </StoreProvider>
      </body>
    </html>
  );
}
