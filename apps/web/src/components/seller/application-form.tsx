"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SellerApplicationView } from "@pixelmart/shared";
import { StatusBadge } from "@/components/management/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import { sellerApplicationApi } from "@/lib/management-api";

export function ApplicationForm() {
  const router = useRouter();
  const [storeName, setStoreName] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [current, setCurrent] = useState<SellerApplicationView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    sellerApplicationApi
      .mine()
      .then((application) => {
        if (!active) return;
        setCurrent(application);
        if (application) {
          setStoreName(application.storeName);
          setDescription(application.description);
          setContactEmail(application.contactEmail);
        }
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof ApiError ? cause.message : "Could not load your application.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await sellerApplicationApi.submit({ storeName, description, contactEmail });
      setCurrent(saved);
      setNotice("Application submitted. An admin will review it shortly.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not submit your application.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingPanel label="Loading your application…" />;
  if (error && !current) return <ErrorPanel message={error} />;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {current && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Current application</CardTitle>
              <CardDescription>
                Submitted {new Date(current.submittedAt).toLocaleString()}
              </CardDescription>
            </div>
            <StatusBadge status={current.status} />
          </CardHeader>
          {current.rejectionReason && (
            <CardContent>
              <Alert variant="error">Reviewer feedback: {current.rejectionReason}</Alert>
            </CardContent>
          )}
        </Card>
      )}

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <ErrorPanel message={error} />}

      <Card>
        <CardHeader>
          <CardTitle>{current ? "Update application" : "Apply to sell"}</CardTitle>
          <CardDescription>
            Tell us about your store. Resubmitting an application replaces the previous one.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={submit}>
            <div className="space-y-2">
              <Label htmlFor="storeName">Store name</Label>
              <Input
                id="storeName"
                value={storeName}
                onChange={(event) => setStoreName(event.target.value)}
                minLength={2}
                maxLength={120}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactEmail">Contact email</Label>
              <Input
                id="contactEmail"
                type="email"
                value={contactEmail}
                onChange={(event) => setContactEmail(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">What will you sell?</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                minLength={20}
                maxLength={5000}
                rows={6}
                required
              />
              <p className="text-xs text-slate-500">At least 20 characters.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={busy}>
                {busy ? "Submitting…" : current ? "Resubmit" : "Submit application"}
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href="/me">Back to account</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
