import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CtaSection() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 pt-4">
      <div className="relative overflow-hidden rounded-2xl border border-brand-400/20 bg-gradient-to-br from-brand-500/15 via-ink-900 to-indigo-500/10 px-6 py-12 text-center sm:px-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand-500/20 blur-3xl"
        />
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-brand-400">
          Join PixelMart
        </p>
        <h2 className="mt-3 text-2xl font-semibold text-white sm:text-3xl">
          Find your next great digital product
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
          Create a free buyer account to purchase and download products. Verified sellers can
          publish their work after approval.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/register">
              Create an account
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/products">Browse the catalog</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
