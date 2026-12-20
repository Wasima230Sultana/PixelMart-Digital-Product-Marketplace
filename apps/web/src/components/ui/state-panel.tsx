import { AlertCircle, Inbox, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shared loading, error and empty states for data views. */
export function LoadingPanel({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-xl border border-white/10 bg-ink-900/60 px-6 py-12 text-sm text-slate-400">
      <Loader2 className="h-4 w-4 animate-spin text-brand-400" />
      {label}
    </div>
  );
}

export function ErrorPanel({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-red-400/25 bg-red-400/5 px-6 py-10 text-center",
        className,
      )}
    >
      <AlertCircle className="mx-auto h-6 w-6 text-red-300" />
      <p className="mt-3 text-sm font-medium text-red-100">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyPanel({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-10 text-center">
      <Inbox className="mx-auto h-6 w-6 text-slate-500" />
      <p className="mt-3 text-sm font-medium text-slate-300">{title}</p>
      {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
    </div>
  );
}
