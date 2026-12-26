"use client";

import { useState } from "react";
import { Check, Plus, ShoppingCart } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useCart, type CartItem } from "@/lib/cart";

export function AddToCartButton({
  product,
  variant = "outline",
  size = "sm",
  className,
}: {
  product: CartItem;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const { addItem, hasItem, authorized } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const inCart = hasItem(product.id) || justAdded;

  if (!authorized) return null;

  return (
    <Button
      type="button"
      variant={inCart ? "default" : variant}
      size={size}
      className={className}
      disabled={inCart}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        addItem(product);
        setJustAdded(true);
      }}
    >
      {inCart ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
      {inCart ? "In cart" : "Add"}
    </Button>
  );
}

export function AddToCartButtonFull({ product }: { product: CartItem }) {
  const { addItem, hasItem, authorized } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const inCart = hasItem(product.id) || justAdded;

  if (!authorized) return null;

  return (
    <Button
      type="button"
      variant={inCart ? "outline" : "default"}
      className="w-full"
      disabled={inCart}
      onClick={() => {
        addItem(product);
        setJustAdded(true);
      }}
    >
      {inCart ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
      {inCart ? "Added to cart" : "Add to cart"}
    </Button>
  );
}
