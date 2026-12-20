import * as React from "react";
import { cn } from "@/lib/utils";

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "error" | "info" | "success";
}

const variants = {
  error: "border-red-500/40 bg-red-500/10 text-red-200",
  info: "border-brand-400/30 bg-brand-400/10 text-brand-400",
  success: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
} as const;

function Alert({ className, variant = "info", ...props }: AlertProps) {
  return (
    <div
      role="status"
      className={cn("rounded-lg border px-4 py-3 text-sm", variants[variant], className)}
      {...props}
    />
  );
}

export { Alert };
