"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

export function Hero(): React.JSX.Element {
  return (
    <section className="relative overflow-hidden border-b border-white/10">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl" />
      <div className="relative mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-24 sm:py-32">
        <motion.span
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="rounded-full border border-brand-400/30 bg-brand-400/10 px-3 py-1 text-xs font-medium text-brand-400"
        >
          Multi-vendor digital marketplace
        </motion.span>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="max-w-3xl text-4xl font-bold leading-tight tracking-tight text-white sm:text-6xl"
        >
          Digital products, delivered{" "}
          <span className="text-brand-400">securely</span>.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg"
        >
          Discover templates, software, and creative assets from verified
          sellers. Verified payments, private downloads, and a marketplace built
          with security at its core.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex flex-wrap gap-3"
        >
          <Button size="lg">Browse products</Button>
          <Button size="lg" variant="outline">
            Start selling
          </Button>
        </motion.div>
      </div>
    </section>
  );
}
