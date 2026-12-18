import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MediConnect AI — Patient Portal',
  description:
    'Access verified doctors, manage appointments, and explore Phase 1 AI-assisted healthcare tools.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-[#F0F7FF] text-slate-900`}>
        {children}
      </body>
    </html>
  );
}
