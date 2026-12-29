"use client";

import { useSyncExternalStore } from "react";
import { catalogByCategory } from "@/lib/inventory";
import { bookingWindow, payWays } from "@/lib/fulfillment";
import { dayLabel } from "@/lib/dates";
import { Button } from "../Button";
import { Page, Section } from "../Page";
import PageHead from "../PageHead";
import Title from "../Title";
import CartDrawer from "./CartDrawer";
import { useCart } from "./CartProvider";
import ProductCard from "./ProductCard";

const FIRST_ROW = 3;
const never = () => () => {};

function CartButton() {
  const { count, openCart } = useCart();
  return (
    <div className="fixed right-6 bottom-6 z-30">
      <Button
        kind="floating"
        onClick={openCart}
        aria-label={count > 0 ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"}
      >
        <span aria-hidden="true">🧺</span>
        Cart
        {count > 0 && <span className="ml-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-2 text-sm text-charcoal">{count}</span>}
      </Button>
    </div>
  );
}

export default function Storefront() {
  const { shop } = useCart();
  // The page may have been made a moment before the cutoff, so the browser works the day out.
  const earliest = useSyncExternalStore(
    never,
    () => dayLabel(bookingWindow(shop.config, new Date(), shop.config.defaultLeadTimeHours).first),
    () => "the next day",
  );

  if (!shop.config.acceptingOrders) {
    return (
      <Page>
        <PageHead look="message" title="Ordering is paused">
          <p>{shop.config.pausedMessage}</p>
        </PageHead>
      </Page>
    );
  }

  const groups = catalogByCategory(shop);
  return (
    <Page>
      <PageHead look="shop" eyebrow="Fresh sourdough, baked to order" title="Order Online">
        <p>
          Pick your pickup or local delivery day at checkout — order today and it can be ready as soon as <strong>{earliest}</strong>. Sourdough loaves need an extra day&apos;s notice. Pay
          by {payWays(shop.config)}.
        </p>
      </PageHead>

      <Section room="last" width="6xl">
        <div className="space-y-14">
          {groups.length === 0 && <p className="text-center text-lg text-muted">Nothing is available to order right now — check back soon!</p>}
          {groups.map(({ category, products }, g) => (
            <div key={category.id}>
              <Title as="h2" look="group">
                {category.name}
              </Title>
              {category.description && <p className="text-muted">{category.description}</p>}
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((product, i) => (
                  <ProductCard key={product.id} product={product} eager={g === 0 && i < FIRST_ROW} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <CartButton />
      <CartDrawer />
    </Page>
  );
}
