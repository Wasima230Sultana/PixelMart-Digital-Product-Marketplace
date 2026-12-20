"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { BadgeCheck, LockKeyhole, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const HIGHLIGHTS = [
  {
    icon: BadgeCheck,
    title: "Verified sellers only",
    body: "Every store is reviewed before its products go live.",
  },
  {
    icon: LockKeyhole,
    title: "Private by design",
    body: "Purchases are tied to your account and delivered through signed links.",
  },
  {
    icon: Sparkles,
    title: "Built for creators",
    body: "Sell digital products without managing inventory or shipping.",
  },
] as const;

/** Shared layout for login and register — one design, two modes. */
export function AuthShell({
  title,
  description,
  children,
  social,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  social?: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-brand-500/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[1fr_440px] lg:items-center lg:gap-16 lg:py-16">
        <motion.section
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="hidden lg:block"
        >
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-brand-400">
            The digital marketplace
          </p>
          <h1 className="mt-4 text-5xl font-semibold leading-tight tracking-tight text-white">
            Buy with confidence.
            <br />
            <span className="bg-gradient-to-r from-brand-400 to-indigo-300 bg-clip-text text-transparent">
              Sell with freedom.
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-400">
            A secure home for digital products — templates, software, media and more. Your account,
            purchases and downloads stay protected.
          </p>

          <div className="mt-10 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title: heading, body }) => (
              <div key={heading} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-400/20 bg-brand-400/10 text-brand-400">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-medium text-white">{heading}</h2>
                  <p className="mt-0.5 text-sm text-slate-400">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
        >
          <Card className="border-white/10 bg-ink-900/80 shadow-2xl shadow-black/40 backdrop-blur-xl">
            <CardHeader className="space-y-2 pb-4">
              <CardTitle className="text-2xl">{title}</CardTitle>
              <CardDescription className="leading-relaxed">{description}</CardDescription>
            </CardHeader>
            <CardContent>
              {children}
              {social && (
                <>
                  <div className="my-6 flex items-center gap-3">
                    <span className="h-px flex-1 bg-white/10" />
                    <span className="text-xs uppercase tracking-wider text-slate-500">
                      or continue with
                    </span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                  {social}
                </>
              )}
              <div className="mt-6 border-t border-white/10 pt-5">{footer}</div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </main>
  );
}
