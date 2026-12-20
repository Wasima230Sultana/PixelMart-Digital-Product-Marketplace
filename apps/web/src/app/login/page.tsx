import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Sign in — PixelMart" };

export default function LoginPage(): React.JSX.Element {
  return <AuthForm mode="login" />;
}
