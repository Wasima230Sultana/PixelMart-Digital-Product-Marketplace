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
        <div className="mx-auto flex max-w-6xl flex-wrap gap-6 px-4 py-3 text-sm">
          <Link href="/seller/dashboard" className="text-white hover:text-brand-400">
            Dashboard
          </Link>
          <Link href="/seller/products" className="text-slate-400 hover:text-white">
            My products
          </Link>
          <Link href="/products" className="text-slate-400 hover:text-white">
            Browse marketplace
          </Link>
        </div>
      </nav>
      {children}
    </RoleGate>
  );
}
