import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/layout/theme-provider";

export function ThemeSwitcher({ className = "" }: { className?: string }) {
  const { theme, setTheme } = useTheme();

  return (
    <div
      role="group"
      aria-label="Color theme"
      className={`inline-flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5 text-xs ${className}`}
    >
      <button
        type="button"
        aria-pressed={theme === "dark"}
        onClick={() => setTheme("dark")}
        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors ${
          theme === "dark" ? "bg-brand-400/15 font-medium text-brand-300" : "text-slate-400"
        }`}
      >
        <Moon className="h-3.5 w-3.5" />
        Dark
      </button>
      <button
        type="button"
        aria-pressed={theme === "light"}
        onClick={() => setTheme("light")}
        className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors ${
          theme === "light" ? "bg-brand-400/15 font-medium text-brand-300" : "text-slate-400"
        }`}
      >
        <Sun className="h-3.5 w-3.5" />
        Light
      </button>
    </div>
  );
}
