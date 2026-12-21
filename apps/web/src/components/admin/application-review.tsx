"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminApplicationView, ApplicationStatus } from "@pixelmart/shared";
import { PageIntro } from "@/components/management/page-intro";
import { StatusBadge } from "@/components/management/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import { adminApi } from "@/lib/management-api";

const FILTERS: Array<{ value: ApplicationStatus | ""; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "", label: "All" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export function ApplicationReview() {
  const [status, setStatus] = useState<ApplicationStatus | "">("pending");
  const [applications, setApplications] = useState<AdminApplicationView[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setApplications(await adminApi.applications(status || undefined));
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load applications.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    let active = true;
    adminApi
      .applications(status || undefined)
      .then((list) => {
        if (!active) return;
        setApplications(list);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof ApiError ? cause.message : "Could not load applications.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status]);

  async function decide(id: string, action: "approve" | "reject"): Promise<void> {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const reason = reasons[id]?.trim() || undefined;
      if (action === "approve") {
        await adminApi.approveApplication(id, reason);
        setNotice("Application approved — the applicant is now a seller.");
      } else {
        await adminApi.rejectApplication(id, reason);
        setNotice("Application rejected.");
      }
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not save the decision.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <PageIntro
        title="Seller applications"
        description="Review store applications. Approval promotes the applicant to seller."
      />

      <div className="mb-6 max-w-xs space-y-2">
        <Label htmlFor="status">Show</Label>
        <Select
          id="status"
          value={status}
          onChange={(event) => {
            setLoading(true);
            setStatus(event.target.value as ApplicationStatus | "");
          }}
        >
          {FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </Select>
      </div>

      {notice && (
        <div className="mb-4">
          <Alert variant="success">{notice}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <ErrorPanel message={error} />
        </div>
      )}
      {loading && <LoadingPanel label="Loading applications…" />}

      {!loading && applications.length === 0 && (
        <EmptyPanel title="No applications" description="No applications match this filter." />
      )}

      {!loading && applications.length > 0 && (
        <div className="space-y-4">
          {applications.map((application) => (
            <Card key={application.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{application.storeName}</CardTitle>
                    <CardDescription>
                      {application.applicant.displayName} · {application.applicant.email}
                    </CardDescription>
                  </div>
                  <StatusBadge status={application.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-400">{application.description}</p>
                <p className="text-xs text-slate-500">
                  Submitted {new Date(application.submittedAt).toLocaleString()}
                </p>
                {application.rejectionReason && (
                  <Alert variant="error">Reason: {application.rejectionReason}</Alert>
                )}
                {application.status === "pending" && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      aria-label={`Optional reason for ${application.storeName}`}
                      value={reasons[application.id] ?? ""}
                      onChange={(event) =>
                        setReasons((current) => ({
                          ...current,
                          [application.id]: event.target.value,
                        }))
                      }
                      placeholder="Optional reason when rejecting"
                    />
                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === application.id}
                        onClick={() => void decide(application.id, "approve")}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyId === application.id}
                        onClick={() => void decide(application.id, "reject")}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
