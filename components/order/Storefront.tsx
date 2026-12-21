"use client";

import { useEffect, useState } from "react";
import { catalogByCategory } from "@/lib/inventory";
import { earliestFulfillment } from "@/lib/fulfillment";
import { useCart } from "./CartProvider";
import ProductCard from "./ProductCard";
import CartDrawer from "./CartDrawer";

function FloatingCartButton() {
  const { count, openCart, hydrated } = useCart();
  return (
    <button
      onClick={openCart}
      className="fixed z-30 bottom-6 right-6 flex items-center gap-2 px-5 py-3 rounded-full text-white font-semibold transition-all"
      style={{
        // --sage-ink: white on it reads 4.7:1 (on --sage-deep it was 3.7:1)
        backgroundColor: "var(--sage-ink)",
        fontFamily: "var(--font-quicksand), sans-serif",
        boxShadow: "0 8px 22px rgba(111, 140, 120, 0.4)",
      }}
      // Starts with the visible word, and keeps the count (the old "Open cart" hid it)
      aria-label={hydrated && count > 0 ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"}
    >
      <span aria-hidden>🧺</span>
      Cart
      {hydrated && count > 0 && (
        <span
          className="ml-1 min-w-6 h-6 px-2 rounded-full flex items-center justify-center text-sm"
          // charcoal on the logo gold: 5.0:1 (white was 2.2:1)
          style={{ backgroundColor: "var(--gold)", color: "var(--charcoal)" }}
        >
          {count}
        </span>
      )}
    </button>
  );
}

export default function Storefront() {
  const { shop } = useCart();
  const shopConfig = shop.config;
  const groups = catalogByCategory(shop);
  // Compute the earliest day in the browser after mount, not during render, so
  // the server's render and the browser's agree (the date is the visitor's now).
  const [readyLabel, setReadyLabel] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- compute date after mount so server and browser renders match
    setReadyLabel(earliestFulfillment(shopConfig).label);
  }, [shopConfig]);

  if (!shopConfig.acceptingOrders) {
    return (
      <main id="main-content" tabIndex={-1} className="min-h-screen section-padding">
        <div className="container mx-auto max-w-2xl text-center">
          <h1 className="text-4xl mb-4" style={{ color: "var(--sage-ink)" }}>
            Ordering is paused
          </h1>
          <div className="divider-sparkle mx-auto mb-6" />
          <p className="text-lg" style={{ color: "var(--text-light)" }}>
            {shopConfig.pausedMessage}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen">
      {/* Hero */}
      <section className="py-14 px-4">
        <div className="container mx-auto max-w-4xl text-center flex flex-col items-center">
          <p className="eyebrow mb-3">Fresh sourdough, baked to order</p>
          <h1 className="text-5xl mb-4" style={{ color: "var(--sage-ink)" }}>
            Order Online
          </h1>
          <div className="divider-sparkle mb-6" />
          <p className="text-lg max-w-2xl" style={{ color: "var(--text-light)" }}>
            Pick your pickup or local delivery day at checkout — order today and it
            can be ready as soon as <strong>{readyLabel ?? "the next day"}</strong>.
            Sourdough loaves need an extra day&apos;s notice. Pay by card, or cash
            at pickup/delivery.
          </p>
        </div>
      </section>

      {/* Catalog */}
      <section className="px-4 pb-28">
        <div className="container mx-auto max-w-6xl">
          {groups.length === 0 ? (
            <p className="text-center text-lg" style={{ color: "var(--text-light)" }}>
              Nothing is available to order right now — check back soon!
            </p>
          ) : (
            groups.map(({ category, products }, gi) => (
              <div key={category.id} className="mb-14">
                <div className="mb-6">
                  <h2 className="text-3xl" style={{ color: "var(--charcoal)" }}>
                    {category.name}
                  </h2>
                  {category.description && (
                    <p className="text-base mt-1" style={{ color: "var(--text-light)" }}>
                      {category.description}
                    </p>
                  )}
                </div>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {products.map((product, pi) => (
                    // The first row's photos are on screen as the menu opens: loaded right away.
                    <ProductCard key={product.id} product={product} eager={gi === 0 && pi < 3} />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <FloatingCartButton />
      <CartDrawer />
    </main>
  );
}
