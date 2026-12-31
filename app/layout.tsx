import '@fontsource-variable/overpass';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './styles.css';

export const metadata: Metadata = {
  title: 'Half Past, a booking demo',
  description: 'Demo: two people can press Book at the same moment, and only one of them gets the time.',
};
export const viewport: Viewport = { themeColor: '#ffcc00' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer>
          <p>
            This demo runs on Cloudflare. For production apps I use Supabase and Vercel.{' '}
            <a href="https://github.com/Bonasrs07/half-past">Source code</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
