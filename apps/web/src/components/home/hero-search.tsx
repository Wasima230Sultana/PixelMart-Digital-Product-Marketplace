"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function HeroSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  return (
    <form
      className="flex w-full max-w-xl flex-col gap-3 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        const term = query.trim();
        router.push(term ? `/products?q=${encodeURIComponent(term)}` : "/products");
      }}
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
        <Input
          aria-label="Search products"
          placeholder="Search templates, tools, creative assets…"
          className="h-10 border-white/15 bg-ink-900/80 pl-10"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <Button type="submit" size="lg">
        <Search className="h-4 w-4" />
        Search
      </Button>
    </form>
  );
}
