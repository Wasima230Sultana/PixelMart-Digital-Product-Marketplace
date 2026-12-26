import type { Metadata } from "next";
import Link from "next/link";
import { RoleGate } from "@/components/management/role-gate";

export const metadata: Metadata = { title: "Seller studio — PixelMart" };

export default function SellerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <RoleGate allow={["seller"]}>
      <nav className="border-b border-white/10 bg-ink-900/60">
        <div className="mx-auto flex max-w-6xl touch-pan-x gap-2 overflow-x-auto px-4 py-2 text-sm sm:gap-4 sm:py-3">
          <Link
            href="/seller/dashboard"
            className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-white hover:bg-white/5 hover:text-brand-400"
          >
            Dashboard
          </Link>
          <Link
            href="/seller/products"
            className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            My products
          </Link>
          <Link
            href="/products"
            className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Browse marketplace
          </Link>
        </div>
      </nav>
      {children}
    </RoleGate>
  );
}
