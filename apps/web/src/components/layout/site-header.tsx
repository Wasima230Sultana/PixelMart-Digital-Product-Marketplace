"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { SessionMenu } from "@/components/auth/session-menu";
import { CartLink } from "@/components/layout/cart-link";
import { DashboardLinks } from "@/components/layout/dashboard-links";
import { ThemeSwitcher } from "@/components/layout/theme-switcher";
import { useRole } from "@/hooks/use-role";
import { useSession } from "@/lib/auth-client";

const mobileLinkClassName =
  "rounded-lg px-3 py-2.5 text-sm text-slate-300 transition-colors hover:bg-white/5 hover:text-white";

export function SiteHeader() {
  const { role } = useRole();
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-ink-950/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="shrink-0 text-lg font-semibold tracking-tight text-white">
          Pixel<span className="text-brand-400">Mart</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden min-w-0 items-center gap-3 text-sm text-slate-300 md:flex lg:gap-5"
        >
          <Link href="/products" className="whitespace-nowrap hover:text-white">
            Explore
          </Link>
          <Link href="/#creators" className="whitespace-nowrap hover:text-white">
            Creators
          </Link>
          <Link href="/#categories" className="whitespace-nowrap hover:text-white">
            Categories
          </Link>
          <DashboardLinks role={role} />
        </nav>

        <div className="flex shrink-0 items-center gap-3 text-sm text-slate-300 sm:gap-4">
          <div className="hidden md:block">
            <ThemeSwitcher />
          </div>
          <CartLink />
          <SessionMenu />
          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-200 transition-colors hover:bg-white/5 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <nav
        id="mobile-navigation"
        aria-label="Mobile navigation"
        className={`${mobileOpen ? "block" : "hidden"} border-t border-white/10 bg-ink-950 px-4 py-3 md:hidden`}
      >
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-1.5">
          <div className="col-span-2 px-3 py-2 md:hidden">
            <ThemeSwitcher />
          </div>
          <Link
            href="/products"
            onClick={() => setMobileOpen(false)}
            className={mobileLinkClassName}
          >
            Explore
          </Link>
          <Link
            href="/#creators"
            onClick={() => setMobileOpen(false)}
            className={mobileLinkClassName}
          >
            Creators
          </Link>
          <Link
            href="/#categories"
            onClick={() => setMobileOpen(false)}
            className={mobileLinkClassName}
          >
            Categories
          </Link>
          {role && (
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className={mobileLinkClassName}
            >
              Dashboard
            </Link>
          )}
          {role === "seller" && (
            <Link
              href="/seller/products"
              onClick={() => setMobileOpen(false)}
              className={mobileLinkClassName}
            >
              Studio
            </Link>
          )}
          {role === "admin" && (
            <Link
              href="/admin/products"
              onClick={() => setMobileOpen(false)}
              className={mobileLinkClassName}
            >
              Admin
            </Link>
          )}
          {role === "buyer" && (
            <>
              <Link
                href="/orders"
                onClick={() => setMobileOpen(false)}
                className={mobileLinkClassName}
              >
                Purchases
              </Link>
              <Link
                href="/apply"
                onClick={() => setMobileOpen(false)}
                className={mobileLinkClassName}
              >
                Become a seller
              </Link>
            </>
          )}
          {!session && (
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className={mobileLinkClassName}
            >
              Log in
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
