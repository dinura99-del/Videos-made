import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'Motion Graphic Shorts — 4K Video Preview',
  description: '4K 9:16 editorial motion graphic Shorts rendered with Node.js, Chromium, and FFmpeg.',
  openGraph: {
    title: 'Motion Graphic Shorts — 4K Video Preview',
    description: '4K 9:16 editorial motion graphic Shorts rendered with Node.js, Chromium, and FFmpeg.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Motion Graphic Shorts — 4K Video Preview',
    description: '4K 9:16 editorial motion graphic Shorts rendered with Node.js, Chromium, and FFmpeg.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
