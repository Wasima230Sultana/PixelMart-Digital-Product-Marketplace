"use client";

import { useState } from "react";
import { AiSearchBox } from "./ai-search-box";
import { AssistantChat } from "./assistant-chat";
import { RecommendationsSection } from "./recommendations-section";

/** Homepage AI discovery: any visitor searches, gets an answer and real approved products. */
export function HomeAiSearch() {
  const [query, setQuery] = useState("");

  return (
    <div className="space-y-6">
      <AiSearchBox value={query} onSubmit={setQuery} onClear={() => setQuery("")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <AssistantChat initialMessage={query || undefined} />
        <RecommendationsSection
          q={query || undefined}
          limit={query ? 4 : 4}
          title={query ? `Picked for “${query}”` : "Picked for you"}
          description={
            query
              ? "Every result is an approved product verified in the catalog."
              : "Suggestions built from real approved products in the catalog."
          }
          className="rounded-2xl border border-white/10 bg-ink-900/60 p-5 sm:p-6"
          gridClassName="grid gap-3 sm:grid-cols-2"
        />
      </div>
    </div>
  );
}
