"use client";

import { useState, type FormEvent } from "react";
import { Star, Trash2 } from "lucide-react";
import type { OwnReviewSummary } from "@pixelmart/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewApi } from "@/lib/reviews-api";

export function ReviewForm({
  productId,
  initialReview,
  onSaved,
  onDeleted,
}: {
  productId: string;
  initialReview?: OwnReviewSummary;
  onSaved: (review: OwnReviewSummary) => void;
  onDeleted: () => void;
}) {
  const [rating, setRating] = useState(initialReview?.rating ?? 0);
  const [title, setTitle] = useState(initialReview?.title ?? "");
  const [body, setBody] = useState(initialReview?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || rating < 1 || body.trim().length < 10) return;

    setBusy(true);
    setError(null);

    try {
      const input = {
        productId,
        rating,
        ...(title.trim() ? { title: title.trim() } : {}),
        body: body.trim(),
      };
      const review = initialReview
        ? await reviewApi.update(initialReview.id, {
            rating,
            title: title.trim(),
            body: body.trim(),
          })
        : await reviewApi.create(input);
      onSaved(review);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your review.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteReview(): Promise<void> {
    if (!initialReview || busy || !window.confirm("Delete your review? This cannot be undone.")) {
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await reviewApi.delete(initialReview.id);
      onDeleted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete your review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="rounded-xl border border-brand-400/20 bg-brand-400/5 p-5"
      onSubmit={(event) => void submit(event)}
    >
      <h3 className="text-base font-semibold text-white">
        {initialReview ? "Update your review" : "Rate this product"}
      </h3>
      <p className="mt-1 text-sm text-slate-400">
        {initialReview
          ? "You can update or remove your verified purchase review."
          : "Your review will be marked as a verified purchase."}
      </p>
      {initialReview?.status === "hidden" && (
        <Alert variant="error" className="mt-4">
          This review was removed by an administrator. Reason:{" "}
          {initialReview.moderationReason ?? "No reason was provided."}
        </Alert>
      )}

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
              <Star className="h-6 w-6" fill={rating >= value ? "currentColor" : "none"} />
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

      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="submit" disabled={busy || rating < 1 || body.trim().length < 10}>
          {busy ? "Saving…" : initialReview ? "Save changes" : "Submit review"}
        </Button>
        {initialReview && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void deleteReview()}
          >
            <Trash2 className="h-4 w-4" />
            Delete review
          </Button>
        )}
      </div>
    </form>
  );
}
