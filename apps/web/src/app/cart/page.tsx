import { CartView } from "@/components/cart/cart-view";
import { RoleGate } from "@/components/management/role-gate";

export const metadata = { title: "Cart — PixelMart" };

export default function CartPage() {
  return (
    <RoleGate allow={["buyer"]}>
      <CartView mode="cart" />
    </RoleGate>
  );
}
