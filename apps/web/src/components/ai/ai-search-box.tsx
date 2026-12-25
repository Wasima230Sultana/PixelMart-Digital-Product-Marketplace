"use client";

import { useState } from "react";
import { Search, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EXAMPLES = [
  "What is PixelMart about?",
  "How do I become a seller?",
  "minimal icon packs for apps",
  "dashboard UI kits under $20",
];

/** Plain-language AI discovery input — usable by anyone, no sign-in required. */
export function AiSearchBox({
  value,
  onSubmit,
  onClear,
}: {
  value: string;
  onSubmit: (query: string) => void;
  onClear: () => void;
}) {
  const [draft, setDraft] = useState(value);

  function submit(query: string): void {
    const clean = query.trim();
    if (!clean) return;
    setDraft(clean);
    onSubmit(clean);
  }

  return (
    <div className="rounded-2xl border border-brand-400/20 bg-gradient-to-br from-ink-900 via-indigo-950/50 to-ink-900 p-5 sm:p-7 shadow-xl shadow-brand-500/5">
      <p className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-brand-400">
        <Sparkles className="h-3.5 w-3.5" />
        AI discovery
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
        Describe what you&apos;re looking for
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Ask anything about PixelMart or search the catalog in plain language. Gemini answers and
        links real approved products — anyone can try it.
      </p>

      <form
        className="mt-5 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          submit(draft);
        }}
      >
        <Input
          aria-label="Describe the digital product you want"
          value={draft}
          maxLength={200}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="e.g. clean dashboard templates with dark mode"
          className="h-12 flex-1 bg-ink-950/70"
        />
        <div className="flex gap-2">
          <Button type="submit" size="lg" className="flex-1 sm:flex-none">
            <Sparkles className="h-4 w-4" />
            Search with AI
          </Button>
          {value && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              aria-label="Clear AI search"
              onClick={() => {
                setDraft("");
                onClear();
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500">Try:</span>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => submit(example)}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-slate-300 transition-colors hover:border-brand-400/40 hover:text-white"
          >
            <Search className="h-3 w-3 text-brand-400" />
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}
