import * as React from "react";
import { cn } from "@/lib/utils";

/** Styled native select — accessible and dependency-free. */
const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "h-10 w-full rounded-lg border border-white/15 bg-ink-900 px-3 text-sm text-slate-100 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";

export { Select };
