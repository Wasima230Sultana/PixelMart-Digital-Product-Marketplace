import Link from "next/link";
import { SessionMenu } from "@/components/auth/session-menu";
import { CartLink } from "@/components/layout/cart-link";
import { DashboardLinks } from "@/components/layout/dashboard-links";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-ink-950/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="text-lg font-semibold tracking-tight text-white">
          Pixel<span className="text-brand-400">Mart</span>
        </Link>
        <nav className="flex items-center gap-4 text-sm text-slate-300 sm:gap-6">
          <Link href="/products" className="hidden hover:text-white sm:inline">
            Explore
          </Link>
          <Link href="/#creators" className="hidden hover:text-white md:inline">
            Creators
          </Link>
          <Link href="/#categories" className="hidden hover:text-white md:inline">
            Categories
          </Link>
          <CartLink />
          <DashboardLinks />
          <SessionMenu />
        </nav>
      </div>
    </header>
  );
}
