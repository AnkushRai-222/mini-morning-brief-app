import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { Header } from '@/components/Header';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Mini Morning Brief',
  description:
    'Fact-only pre-market stock brief calculated from end-of-day price data.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col font-sans">
        <Header />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-9">
          {children}
        </main>
        <footer className="px-4 py-6 text-center text-xs text-slate-500">
          <span className="glass-pill px-3.5 py-1.5">
            Sample fictional market data · Facts and rule-based flags only, never investment advice.
          </span>
        </footer>
      </body>
    </html>
  );
}
