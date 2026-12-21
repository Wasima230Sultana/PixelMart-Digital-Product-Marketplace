import type { Metadata } from "next";
import { PageIntro } from "@/components/management/page-intro";
import { RoleGate } from "@/components/management/role-gate";
import { ApplicationForm } from "@/components/seller/application-form";

export const metadata: Metadata = { title: "Become a seller — PixelMart" };

export default function ApplyPage(): React.JSX.Element {
  return (
    <RoleGate allow={["buyer"]}>
      <main className="mx-auto max-w-6xl px-4 py-10">
        <PageIntro
          title="Become a seller"
          description="Apply once, then our admins will review your store. Approved sellers can publish products."
        />
        <ApplicationForm />
      </main>
    </RoleGate>
  );
}
