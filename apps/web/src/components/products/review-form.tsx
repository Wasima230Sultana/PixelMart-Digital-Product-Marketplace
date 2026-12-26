"use client";

import { useState, type FormEvent } from "react";
import { Star } from "lucide-react";
import type { ReviewSummary } from "@pixelmart/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewApi } from "@/lib/reviews-api";

export function ReviewForm({
  productId,
  onCreated,
}: {
  productId: string;
  onCreated: (review: ReviewSummary) => void;
}) {
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || rating < 1 || body.trim().length < 10) return;

    setBusy(true);
    setError(null);

    try {
      const review = await reviewApi.create({
        productId,
        rating,
        ...(title.trim() ? { title: title.trim() } : {}),
        body: body.trim(),
      });
      onCreated(review);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit your review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="rounded-xl border border-brand-400/20 bg-brand-400/5 p-5"
      onSubmit={(event) => void submit(event)}
    >
      <h3 className="text-base font-semibold text-white">Rate this product</h3>
      <p className="mt-1 text-sm text-slate-400">
        Your review will be marked as a verified purchase.
      </p>

      <fieldset className="mt-4">
        <legend className="text-sm font-medium text-slate-200">Your rating</legend>
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Product rating">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
              onClick={() => setRating(value)}
              className="rounded p-1 text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            >
              <Star
                className="h-6 w-6"
                fill={rating >= value ? "currentColor" : "none"}
              />
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 space-y-2">
        <Label htmlFor="review-title">Title (optional)</Label>
        <Input
          id="review-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          disabled={busy}
        />
      </div>

      <div className="mt-4 space-y-2">
        <Label htmlFor="review-body">Your review</Label>
        <Textarea
          id="review-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          minLength={10}
          maxLength={5000}
          rows={4}
          required
          disabled={busy}
          placeholder="What did you like about this product?"
        />
      </div>

      {error && (
        <Alert variant="error" className="mt-4">
          {error}
        </Alert>
      )}

      <Button
        className="mt-4"
        type="submit"
        disabled={busy || rating < 1 || body.trim().length < 10}
      >
        {busy ? "Submitting…" : "Submit review"}
      </Button>
    </form>
  );
}
