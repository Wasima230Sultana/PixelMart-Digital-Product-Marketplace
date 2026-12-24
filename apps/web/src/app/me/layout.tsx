import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "My account — PixelMart" };

export default function AccountLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <>
      <nav className="border-b border-white/10 bg-ink-900/60">
        <div className="mx-auto flex max-w-6xl gap-6 px-4 py-3 text-sm">
          <Link href="/me" className="text-slate-400 hover:text-white">
            Profile
          </Link>
          <Link href="/me/dashboard" className="text-white hover:text-brand-400">
            Dashboard
          </Link>
        </div>
      </nav>
      {children}
    </>
  );
}
