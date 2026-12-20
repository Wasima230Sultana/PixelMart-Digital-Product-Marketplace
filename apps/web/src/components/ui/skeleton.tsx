import { cn } from "@/lib/utils";

/** Lightweight loading placeholder — no extra dependency. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-white/[0.07]", className)} />;
}
