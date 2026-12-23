import { CartView } from "@/components/cart/cart-view";
import { RoleGate } from "@/components/management/role-gate";

export const metadata = { title: "Checkout — PixelMart" };

export default function CheckoutPage() {
  return (
    <RoleGate allow={["buyer"]}>
      <CartView mode="checkout" />
    </RoleGate>
  );
}
