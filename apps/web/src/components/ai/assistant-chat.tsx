"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, RotateCcw, Send, Sparkles, User, X } from "lucide-react";
import type { ChatRequest, ChatResponse } from "@pixelmart/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { aiApi } from "@/lib/ai-api";

interface Message {
  role: "user" | "assistant";
  content: string;
  source?: ChatResponse["source"];
  suggestions?: ChatResponse["suggestions"];
}

const STARTERS = [
  "What is PixelMart about?",
  "How do I become a seller?",
  "Recommend a dashboard template",
  "How do downloads work?",
];

/** Reusable conversational AI assistant — no sign-in required. */
export function AssistantChat({
  initialMessage,
  compact = false,
  onClose,
}: {
  initialMessage?: string;
  compact?: boolean;
  onClose?: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sentInitial = useRef<string | undefined>(undefined);

  async function send(text: string): Promise<void> {
    const clean = text.trim();
    if (!clean || loading) return;
    setDraft("");
    setError(null);
    const history: ChatRequest["history"] = messages
      .slice(-10)
      .map((message) => ({ role: message.role, content: message.content }));
    setMessages((current) => [...current, { role: "user", content: clean }]);
    setLoading(true);
    try {
      const data = await aiApi.chat({ message: clean, history });
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer,
          source: data.source,
          suggestions: data.suggestions,
        },
      ]);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "The assistant is unavailable. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialMessage && initialMessage !== sentInitial.current) {
      sentInitial.current = initialMessage;
      void send(initialMessage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, loading]);

  return (
    <div
      className={`flex flex-col ${compact ? "h-[520px]" : "h-[460px]"} rounded-2xl border border-white/10 bg-ink-900/90`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500/20 text-brand-400">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">Ask PixelMart AI</p>
            <p className="text-xs text-slate-400">Ask anything about the app or catalog</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 px-0"
              aria-label="Clear conversation"
              onClick={() => {
                setMessages([]);
                setError(null);
              }}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          )}
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 px-0"
              aria-label="Close assistant"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-300">
              Hi! Ask me anything — what PixelMart is, how buying or selling works, or which digital
              products to pick.
            </p>
            <div className="flex flex-wrap gap-2">
              {STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void send(starter)}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition-colors hover:border-brand-400/40 hover:text-white"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={`${index}-${message.role}`}
            className={`flex gap-2 ${message.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {message.role === "assistant" && (
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-brand-400">
                <Bot className="h-3.5 w-3.5" />
              </span>
            )}
            <div
              className={`max-w-[85%] space-y-2 rounded-xl px-3 py-2 text-sm ${
                message.role === "user"
                  ? "bg-brand-500 text-white"
                  : "border border-white/10 bg-ink-950/70 text-slate-200"
              }`}
            >
              <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
              {message.source && (
                <Badge variant="neutral" className="text-[10px]">
                  {message.source === "gemini" ? "Gemini" : "Catalog guide"}
                </Badge>
              )}
              {message.suggestions && message.suggestions.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {message.suggestions.map((item) => (
                    <Link
                      key={item.productId}
                      href={`/products/${item.product.slug}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-ink-900/80 px-2.5 py-2 text-xs transition-colors hover:border-brand-400/40"
                    >
                      <span className="truncate font-medium text-white">{item.product.title}</span>
                      <span className="shrink-0 text-brand-400">
                        ${(item.product.price / 100).toFixed(2)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {message.role === "user" && (
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300">
                <User className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
        ))}

        {loading && <p className="text-xs text-slate-400">Thinking…</p>}
        {error && <p className="text-xs text-amber-300">{error}</p>}
        <div ref={bottomRef} />
      </div>

      <form
        className="flex items-center gap-2 border-t border-white/10 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <Input
          aria-label="Ask PixelMart AI anything"
          value={draft}
          maxLength={2000}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask anything…"
          className="h-10 flex-1 bg-ink-950/70"
        />
        <Button
          type="submit"
          size="sm"
          className="h-10 w-10 px-0"
          disabled={loading || !draft.trim()}
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
