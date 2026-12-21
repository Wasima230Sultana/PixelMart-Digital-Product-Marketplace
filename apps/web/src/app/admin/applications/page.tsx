import type { Metadata } from "next";
import { ApplicationReview } from "@/components/admin/application-review";

export const metadata: Metadata = { title: "Review applications — PixelMart" };

export default function AdminApplicationsPage(): React.JSX.Element {
  return <ApplicationReview />;
}
