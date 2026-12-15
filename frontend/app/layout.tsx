import type { Metadata } from 'next';
import { DM_Sans, Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' });

export const metadata: Metadata = {
  title: 'IntervAI — Personalized AI Mock Interviews',
  description: 'Resume-aware AI interview practice grounded in RAG and structured rubric evaluation.',
  icons: {
    icon: '/images/intervai-logo.jpg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${dmSans.variable}`}>
      <body className="font-sans bg-warmwhite text-charcoal min-h-screen">{children}</body>
    </html>
  );
}
