import { PaymentFailedView } from "@/components/checkout/payment-failed-view";

export const metadata = { title: "Payment failed — PixelMart" };

export default async function CheckoutFailedPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  const params = await searchParams;
  const value = params.session_id;
  const sessionId = Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
  return <PaymentFailedView sessionId={sessionId} />;
}
