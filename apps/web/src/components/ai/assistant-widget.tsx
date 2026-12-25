"use client";

import { useState } from "react";
import { MessageCircle, Sparkles } from "lucide-react";
import { AssistantChat } from "./assistant-chat";

/** Floating Ask AI button available on every page, including after a refresh. */
export function AssistantWidget() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col items-end gap-3">
      {open && (
        <div className="w-[min(92vw,380px)] shadow-2xl shadow-black/40">
          <AssistantChat compact onClose={() => setOpen(false)} />
        </div>
      )}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ask PixelMart AI"
          className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/30 transition-transform hover:scale-105"
        >
          <Sparkles className="h-4 w-4" />
          Ask AI
          <MessageCircle className="h-4 w-4 opacity-80" />
        </button>
      )}
    </div>
  );
}
