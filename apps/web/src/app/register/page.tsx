import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Create account — PixelMart" };

export default function RegisterPage(): React.JSX.Element {
  return <AuthForm mode="register" />;
}
