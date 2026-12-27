import { Badge, type BadgeProps } from "@/components/ui/badge";

const LABELS: Record<string, { label: string; variant: BadgeProps["variant"] }> = {
  draft: { label: "Draft", variant: "neutral" },
  pending_review: { label: "In review", variant: "warning" },
  approved: { label: "Live", variant: "success" },
  rejected: { label: "Rejected", variant: "danger" },
  archived: { label: "Archived", variant: "neutral" },
  pending: { label: "Pending", variant: "warning" },
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "neutral" },
  suspended: { label: "Suspended", variant: "danger" },
  pending_payment: { label: "Awaiting payment", variant: "warning" },
  paid: { label: "Paid", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
  refunded: { label: "Refunded", variant: "neutral" },
  visible: { label: "Visible", variant: "success" },
  hidden: { label: "Hidden", variant: "danger" },
};

/** One visual language for product, application and category states. */
export function StatusBadge({ status }: { status: string }) {
  const value = LABELS[status] ?? { label: status, variant: "neutral" as const };
  return <Badge variant={value.variant}>{value.label}</Badge>;
}
