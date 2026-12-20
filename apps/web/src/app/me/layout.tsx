import type { Metadata } from "next";

export const metadata: Metadata = { title: "My account — PixelMart" };

export default function AccountLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return <>{children}</>;
}
