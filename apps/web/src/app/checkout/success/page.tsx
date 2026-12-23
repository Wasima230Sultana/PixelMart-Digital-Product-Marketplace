import { PaymentSuccessView } from "@/components/checkout/payment-success-view";

export const metadata = { title: "Payment confirmed — PixelMart" };

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  const params = await searchParams;
  const value = params.session_id;
  const sessionId = Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
  return <PaymentSuccessView sessionId={sessionId} />;
}
