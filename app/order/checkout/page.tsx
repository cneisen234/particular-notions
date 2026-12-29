import type { Metadata } from "next";
import { CartProvider } from "@/components/order/CartProvider";
import CheckoutForm from "@/components/order/CheckoutForm";
import { getShop } from "@/lib/shop";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Pick your day and place your order with Megan’s Sourdough.",
};

// The shop's settings and what's left come from the database on every visit.
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  // These two are meant for browsers; the key that can charge stays on the server.
  const square = { appId: process.env.SQUARE_APPLICATION_ID ?? "", locationId: process.env.SQUARE_LOCATION_ID ?? "", env: process.env.SQUARE_ENV ?? "sandbox" };
  return (
    <CartProvider shop={await getShop()}>
      <CheckoutForm square={square} />
    </CartProvider>
  );
}
