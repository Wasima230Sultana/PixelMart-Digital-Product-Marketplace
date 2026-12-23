import { CartView } from "@/components/cart/cart-view";

export const metadata = { title: "Cart — PixelMart" };

export default function CartPage() {
  return <CartView mode="cart" />;
}
