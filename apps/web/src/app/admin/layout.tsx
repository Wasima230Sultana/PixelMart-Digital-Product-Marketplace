import type { Metadata } from "next";
import Link from "next/link";
import { RoleGate } from "@/components/management/role-gate";

export const metadata: Metadata = { title: "Admin — PixelMart" };

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <RoleGate allow={["admin"]}>
      <nav className="border-b border-white/10 bg-ink-900/60">
        <div className="mx-auto flex max-w-6xl touch-pan-x gap-2 overflow-x-auto px-4 py-2 text-sm sm:gap-4 sm:py-3">
          <Link
            href="/admin/dashboard"
            className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-white hover:bg-white/5 hover:text-brand-400"
          >
            Dashboard
          </Link>
          <Link
            href="/admin/products"
            className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Products
          </Link>
          <Link
            href="/admin/applications"
            className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Applications
          </Link>
          <Link
            href="/admin/categories"
            className="shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Categories
          </Link>
        </div>
      </nav>
      {children}
    </RoleGate>
  );
}
