import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "PixelMart — Digital products marketplace",
  description:
    "A secure multi-vendor marketplace for digital products: discover, buy, download, and sell.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="en">
      <body className="antialiased">
        <header className="sticky top-0 z-50 border-b border-white/10 bg-ink-950/80 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
            <Link href="/" className="text-lg font-semibold tracking-tight text-white">
              Pixel<span className="text-brand-400">Mart</span>
            </Link>
            <nav className="flex items-center gap-6 text-sm text-slate-300">
              <Link href="/#features" className="hover:text-white">
                Features
              </Link>
              <a
                href="http://localhost:4000/health"
                className="rounded-lg border border-white/15 px-3 py-1.5 hover:bg-white/10 hover:text-white"
              >
                API status
              </a>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
