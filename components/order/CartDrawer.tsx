"use client";

import { useRef } from "react";
import { formatCents, formatPercent } from "@/lib/money";
import { packName } from "@/lib/inventory";
import { Button, RoundButton, TextButton } from "../Button";
import Stepper from "../Stepper";
import Title from "../Title";
import { useDialog } from "../use-dialog";
import { lineKey, useCart } from "./CartProvider";
import FreeDelivery from "./FreeDelivery";
import OrderTable from "./OrderTable";
import SliceSwitch from "./SliceSwitch";
import WhyFull from "./WhyFull";

export default function CartDrawer() {
  const { shop, enriched, count, subtotalCents, setQty, isFull, isOpen, closeCart } = useCart();
  const panelRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useDialog(isOpen, closeCart, panelRef);
  // A line that goes takes its buttons with it, and the cursor would be lost with them.
  const focusHeading = () => requestAnimationFrame(() => headingRef.current?.focus());

  return (
    <>
      <div onClick={closeCart} aria-hidden="true" className={`fixed inset-0 z-60 bg-charcoal/45 transition-opacity duration-300 ${isOpen ? "" : "pointer-events-none opacity-0"}`} />

      <div
        ref={panelRef}
        inert={!isOpen}
        className={`fixed top-0 right-0 z-70 flex h-full w-full max-w-md flex-col bg-cream transition-transform duration-300 lg:max-w-6xl ${isOpen ? "shadow-(--shadow-drawer)" : "translate-x-full"}`}
        role="dialog"
        aria-modal={isOpen || undefined}
        aria-label="Your cart"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <Title as="h2" look="part" ref={headingRef} tabIndex={-1}>
            Your Order{count > 0 ? ` (${count})` : ""}
          </Title>
          <p className="sr-only" aria-live="polite">
            {count === 0 ? "Your cart is empty" : `${count} ${count === 1 ? "item" : "items"} in your cart`}
          </p>
          <RoundButton size={36} look="wash" label="Close cart" onClick={closeCart}>
            ×
          </RoundButton>
        </div>

        <div className="cart-body">
          <OrderTable />
          <div className="min-w-0">
            {enriched.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center lg:py-24">
                <p className="mb-2 text-lg">Your cart is empty</p>
                <p className="text-sm text-muted">Add something from the menu to get started.</p>
              </div>
            ) : (
              <ul className="space-y-4">
                {enriched.map((item) => (
                  <li key={lineKey(item)} className="flex gap-3 border-b border-border pb-4">
                    <div className="flex-1">
                      <p className="font-semibold">{packName(item.product, item.pack)}</p>
                      <p className="mb-2 text-sm text-muted">
                        {formatCents(item.option.priceCents)} each
                        {item.slicingCents > 0 ? ` · slicing ${formatCents(item.slicingCents)}` : ""}
                      </p>
                      {item.product.canSlice && (
                        <div className="mb-3">
                          <SliceSwitch item={item} />
                        </div>
                      )}
                      <div className="flex items-center gap-3">
                        <Stepper
                          small
                          count={item.qty}
                          name={item.name}
                          full={isFull(item.productId, item.option)}
                          onChange={(qty) => {
                            if (qty === 0) focusHeading();
                            setQty(item, qty);
                          }}
                        />
                        <TextButton
                          look="quiet"
                          onClick={() => {
                            focusHeading();
                            setQty(item, 0);
                          }}
                          aria-label={`Remove ${item.name}`}
                        >
                          Remove
                        </TextButton>
                      </div>
                      <WhyFull product={item.product} option={item.option} />
                    </div>
                    <p className="font-semibold text-sage-text">{formatCents(item.lineTotalCents)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {enriched.length > 0 && (
          <div className="space-y-1 border-t border-border px-6 py-5">
            <p className="flex items-center justify-between">
              Subtotal <span className="text-xl font-semibold">{formatCents(subtotalCents)}</span>
            </p>
            <FreeDelivery config={shop.config} subtotalCents={subtotalCents} />
            <p className="pb-3 text-xs text-muted">Delivery fee and (for card) the {formatPercent(shop.config.cardSurchargeBps)} surcharge are calculated at checkout.</p>
            <Button wide href="/order/checkout" onClick={closeCart}>
              Go to checkout
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
