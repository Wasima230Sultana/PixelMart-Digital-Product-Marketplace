import type { Metadata } from "next";
import { AssistantWidget } from "@/components/ai/assistant-widget";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { CartProvider } from "@/lib/cart";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

export const metadata: Metadata = {
  title: "PixelMart — Digital products marketplace",
  description:
    "A secure multi-vendor marketplace for digital products: discover, buy, download, and sell.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className="antialiased">
        <CartProvider>
          <SiteHeader />
          <div className="min-h-[calc(100vh-4rem)]">{children}</div>
          <SiteFooter />
          <AssistantWidget />
        </CartProvider>
      </body>
    </html>
  );
}
