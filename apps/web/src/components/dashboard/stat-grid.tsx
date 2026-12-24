"use client";

import { motion } from "framer-motion";
import type { StatMetric } from "@pixelmart/shared";
import { formatUsd } from "@/lib/catalog";

export function formatStat(value: number, format: StatMetric["format"]): string {
  if (format === "currency") return formatUsd(value);
  if (format === "decimal") return value.toFixed(1);
  return new Intl.NumberFormat("en-US").format(value);
}

/** Reusable KPI cards driven entirely by aggregated server values. */
export function StatGrid({ stats }: { stats: StatMetric[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: index * 0.04 }}
          className="rounded-xl border border-white/10 bg-ink-900 p-4 sm:p-5 shadow-lg"
        >
          <p className="text-xs uppercase tracking-wide text-slate-400">{stat.label}</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">
            {formatStat(stat.value, stat.format)}
          </p>
          {stat.hint && <p className="mt-1 text-xs text-slate-500">{stat.hint}</p>}
        </motion.div>
      ))}
    </div>
  );
}
