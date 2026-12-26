"use client";

import Link from "next/link";
import type { Role } from "@pixelmart/shared";

/** Role-aware shortcuts; the API remains the real authority. */
export function DashboardLinks({ role }: { role: Role | null }) {
  if (!role) return null;

  return (
    <>
      <Link href="/dashboard" className="hidden hover:text-white md:inline">
        Dashboard
      </Link>
      {role === "seller" && (
        <Link href="/seller/products" className="hidden hover:text-white md:inline">
          Studio
        </Link>
      )}
      {role === "admin" ? (
        <Link href="/admin/products" className="hidden hover:text-white md:inline">
          Admin
        </Link>
      ) : role === "buyer" ? (
        <>
          <Link href="/orders" className="hidden hover:text-white md:inline">
            Purchases
          </Link>
          <Link href="/apply" className="hidden hover:text-white md:inline">
            Sell
          </Link>
        </>
      ) : null}
    </>
  );
}
