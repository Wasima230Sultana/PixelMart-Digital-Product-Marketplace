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
        <div className="mx-auto flex max-w-6xl flex-wrap gap-6 px-4 py-3 text-sm">
          <Link href="/admin/dashboard" className="text-white hover:text-brand-400">
            Dashboard
          </Link>
          <Link href="/admin/products" className="text-slate-400 hover:text-white">
            Products
          </Link>
          <Link href="/admin/applications" className="text-slate-400 hover:text-white">
            Applications
          </Link>
          <Link href="/admin/categories" className="text-slate-400 hover:text-white">
            Categories
          </Link>
        </div>
      </nav>
      {children}
    </RoleGate>
  );
}
