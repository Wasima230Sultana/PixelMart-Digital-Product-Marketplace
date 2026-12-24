"use client";

import { useState } from "react";
import { AiSearchBox } from "./ai-search-box";
import { RecommendationsSection } from "./recommendations-section";

/** Homepage AI discovery: any visitor searches, results are real approved products. */
export function HomeAiSearch() {
  const [query, setQuery] = useState("");

  return (
    <div className="space-y-6">
      <AiSearchBox value={query} onSubmit={setQuery} onClear={() => setQuery("")} />
      <RecommendationsSection
        q={query || undefined}
        limit={query ? 8 : 4}
        title={query ? `Picked for “${query}”` : "Picked for you"}
        description={
          query
            ? "Every result is an approved product verified in the catalog."
            : "Suggestions built from real approved products in the catalog."
        }
        className=""
      />
    </div>
  );
}
