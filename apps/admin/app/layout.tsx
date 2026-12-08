import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Suit UP admin',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // The CSP nonce is per request, so every page renders dynamically. Next.js reads the
  // nonce from the request's CSP header (set in proxy.ts) and applies it to its scripts.
  await connection();
  return (
    <html lang="en-GH">
      <body className="bg-paper text-ink antialiased">{children}</body>
    </html>
  );
}
