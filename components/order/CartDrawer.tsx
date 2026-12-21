"use client";

import Link from "next/link";
import { useRef } from "react";
import { formatCents } from "@/lib/money";
import { packName } from "@/lib/inventory";
import { lineKey, useCart } from "./CartProvider";
import SliceSwitch from "./SliceSwitch";
import { useDialog } from "../use-dialog";

export default function CartDrawer() {
  const { shop, enriched, count, subtotalCents, setQty, remove, setSliced, limitUsed, isOpen, closeCart } = useCart();

  // Focus moves in, Tab stays inside, Escape closes, focus returns to the Cart
  // button, and the page behind doesn't scroll. Closed, the panel is inert.
  const panelRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useDialog(isOpen, closeCart, panelRef);
  // When a line disappears (Remove, or − to zero) its buttons go with it: keep
  // focus in the cart by landing it on the heading.
  const focusHeading = () => requestAnimationFrame(() => headingRef.current?.focus());

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={closeCart}
        aria-hidden={!isOpen}
        className="fixed inset-0 z-[60] transition-opacity duration-300"
        style={{
          backgroundColor: "rgba(64, 58, 50, 0.45)",
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? "auto" : "none",
        }}
      />

      {/* Panel */}
      <aside
        ref={panelRef}
        inert={!isOpen || undefined}
        className="fixed top-0 right-0 z-[70] h-full w-full max-w-md flex flex-col transition-transform duration-300"
        style={{
          backgroundColor: "var(--cream)",
          transform: isOpen ? "translateX(0)" : "translateX(100%)",
          boxShadow: "-8px 0 30px rgba(0,0,0,0.12)",
        }}
        role="dialog"
        aria-modal={isOpen || undefined}
        aria-label="Your cart"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-5"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          <h2 ref={headingRef} tabIndex={-1} className="text-2xl outline-none" style={{ color: "var(--charcoal)" }}>
            Your Order{count > 0 ? ` (${count})` : ""}
          </h2>
          <p className="sr-only" aria-live="polite">
            {count === 0 ? "Your cart is empty" : `${count} ${count === 1 ? "item" : "items"} in your cart`}
          </p>
          <button
            onClick={closeCart}
            aria-label="Close cart"
            className="w-9 h-9 rounded-full flex items-center justify-center text-xl transition-colors"
            style={{ backgroundColor: "rgba(156, 181, 163, 0.18)", color: "var(--charcoal)" }}
          >
            ×
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {enriched.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <p className="text-lg mb-2" style={{ color: "var(--charcoal)" }}>
                Your cart is empty
              </p>
              <p className="text-sm" style={{ color: "var(--text-light)" }}>
                Add something from the menu to get started.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {enriched.map((item) => {
                // Another of this pack wouldn't fit in the most left on any one day.
                const atLimit = limitUsed(item.productId) + item.option.limitUnits > item.product.remaining;
                return (
                  <li
                    key={lineKey(item.productId, item.pack, item.sliced)}
                    className="flex gap-3 pb-4"
                    style={{ borderBottom: "1px solid var(--border)" }}
                  >
                    <div className="flex-1">
                      <p className="font-semibold" style={{ color: "var(--charcoal)" }}>
                        {packName(item.product, item.pack)}
                      </p>
                      <p className="text-sm mb-2" style={{ color: "var(--text-light)" }}>
                        {formatCents(item.option.priceCents)} each
                        {item.slicingCents > 0 ? ` · slicing ${formatCents(item.slicingCents)}` : ""}
                      </p>
                      {item.product.canSlice ? (
                        <div className="mb-3">
                          <SliceSwitch on={item.sliced} feeCents={shop.config.slicingFeeCents} name={packName(item.product, item.pack)} onChange={(on) => setSliced(item.productId, item.pack, on)} />
                        </div>
                      ) : null}
                      <div className="flex items-center gap-3">
                        <div
                          className="flex items-center gap-3 rounded-full px-2 py-1"
                          style={{ border: "1px solid var(--border)", backgroundColor: "var(--white)" }}
                        >
                          <button
                            onClick={() => {
                              if (item.qty === 1) focusHeading();
                              setQty(item.productId, item.pack, item.sliced, item.qty - 1);
                            }}
                            aria-label={`Remove one ${item.name}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-lg leading-none"
                            style={{ color: "var(--sage-deep)" }}
                          >
                            −
                          </button>
                          <span className="w-5 text-center font-semibold" style={{ color: "var(--charcoal)" }}>
                            {item.qty}
                          </span>
                          <button
                            onClick={() => setQty(item.productId, item.pack, item.sliced, item.qty + 1)}
                            disabled={atLimit}
                            aria-label={`Add one ${item.name}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-lg leading-none"
                            style={{ color: atLimit ? "var(--border)" : "var(--sage-deep)", cursor: atLimit ? "not-allowed" : "pointer" }}
                          >
                            +
                          </button>
                        </div>
                        <button
                          onClick={() => {
                            focusHeading();
                            remove(item.productId, item.pack, item.sliced);
                          }}
                          className="text-sm underline"
                          style={{ color: "var(--text-light)" }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <div className="font-semibold" style={{ color: "var(--sage-text)" }}>
                      {formatCents(item.lineTotalCents)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {enriched.length > 0 && (
          <div className="px-6 py-5" style={{ borderTop: "1px solid var(--border)" }}>
            <div className="flex items-center justify-between mb-1">
              <span style={{ color: "var(--charcoal)" }}>Subtotal</span>
              <span className="text-xl font-semibold" style={{ color: "var(--charcoal)" }}>
                {formatCents(subtotalCents)}
              </span>
            </div>
            {/* Free delivery, right at the cart (Megan's request, 2026-10-23): the same words checkout uses. */}
            {shop.config.freeDeliveryThresholdCents > 0 ? (
              <p className="text-sm font-semibold mb-1" style={{ color: "var(--sage-text)" }}>
                {subtotalCents >= shop.config.freeDeliveryThresholdCents
                  ? "🎉 You've qualified for free delivery!"
                  : `Add ${formatCents(shop.config.freeDeliveryThresholdCents - subtotalCents)} more for free delivery (orders ${formatCents(shop.config.freeDeliveryThresholdCents)}+).`}
              </p>
            ) : null}
            <p className="text-xs mb-4" style={{ color: "var(--text-light)" }}>
              Delivery fee and (for card) the {shop.config.cardSurchargeBps / 100}% surcharge are calculated at checkout.
            </p>
            <Link
              href="/order/checkout"
              onClick={closeCart}
              className="btn-primary w-full text-center"
              style={{ display: "block" }}
            >
              Go to checkout
            </Link>
          </div>
        )}
      </aside>
    </>
  );
}
