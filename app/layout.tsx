import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { SupportProvider } from '@/lib/support/store';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'SafeSpace — Confidential Reporting & Evidence Vault',
  description:
    'Discreetly preserve evidence in private cloud storage and submit confidential incident reports on your own terms.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SupportProvider>{children}</SupportProvider>
      </body>
    </html>
  );
}
