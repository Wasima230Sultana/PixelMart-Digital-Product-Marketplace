import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const LINKS = [
  {
    title: "Marketplace",
    items: [
      { label: "Explore products", href: "/products" },
      { label: "Categories", href: "/#categories" },
      { label: "Featured creators", href: "/#creators" },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "Sign in", href: "/login" },
      { label: "Create account", href: "/register" },
      { label: "My account", href: "/me" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-ink-950">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
        <div>
          <p className="text-lg font-semibold text-white">
            Pixel<span className="text-brand-400">Mart</span>
          </p>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">
            A secure marketplace for digital products from verified independent creators.
          </p>
          <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-brand-400" />
            Payments verified server-side. Files stay private.
          </p>
        </div>
        {LINKS.map((group) => (
          <div key={group.title}>
            <h3 className="text-sm font-medium text-white">{group.title}</h3>
            <ul className="mt-4 space-y-2 text-sm text-slate-400">
              {group.items.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/5 py-5 text-center text-xs text-slate-600">
        © {new Date().getFullYear()} PixelMart. Built for secure digital commerce.
      </div>
    </footer>
  );
}
