import { PaymentStatusView } from "@/components/checkout/payment-status-view";

export const metadata = { title: "Checkout cancelled — PixelMart" };

export default function CheckoutCancelPage() {
  return (
    <PaymentStatusView
      variant="cancel"
      title="Checkout cancelled"
      description="You left Stripe Checkout before paying. Your cart is unchanged and no charge was made — return to your cart whenever you're ready."
    />
  );
}
