import { Badge, type BadgeProps } from "@/components/ui/badge";

const LABELS: Record<string, { label: string; variant: BadgeProps["variant"] }> = {
  draft: { label: "Draft", variant: "neutral" },
  pending_review: { label: "In review", variant: "warning" },
  approved: { label: "Live", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
  pending: { label: "Pending", variant: "warning" },
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "neutral" },
};

/** One visual language for product, application and category states. */
export function StatusBadge({ status }: { status: string }) {
  const value = LABELS[status] ?? { label: status, variant: "neutral" as const };
  return <Badge variant={value.variant}>{value.label}</Badge>;
}
