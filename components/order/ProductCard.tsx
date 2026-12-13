"use client";

import Image from "next/image";
import { useState } from "react";
import { asPackSize, isOrderable, packName, packOptions, type PackSize, type Product } from "@/lib/inventory";
import { formatCents } from "@/lib/money";
import { useCart } from "./CartProvider";

/** Product photo with a graceful sage placeholder if the image is missing. */
function ProductImage({ product, eager }: { product: Product; eager: boolean }) {
  const [failed, setFailed] = useState(false);
  const showPlaceholder = !product.imageUrl || failed;

  return (
    <div
      className="relative w-full aspect-square overflow-hidden"
      style={{ backgroundColor: "var(--sage-soft)" }}
    >
      {showPlaceholder ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            viewBox="0 0 64 64"
            width="72"
            height="72"
            fill="none"
            stroke="var(--sage-deep)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ opacity: 0.7 }}
            aria-hidden="true"
          >
            {/* Loaf of bread */}
            <path d="M12 34c0-8.8 9-15 20-15s20 6.2 20 15c0 1.9-1.6 3-3.6 3H15.6C13.6 37 12 35.9 12 34Z" />
            <path d="M15 37v10.5C15 50 17 52 19.5 52h25c2.5 0 4.5-2 4.5-4.5V37" />
            <path d="M26 25l-3 7M36 24l-3 8M46 25l-3 7" />
          </svg>
        </div>
      ) : (
        // Resized for the card (owners upload full-size phone photos in Pilot Light); a broken one falls back to the loaf.
        <Image
          src={product.imageUrl!}
          alt={product.name}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-contain p-3"
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export default function ProductCard({ product, eager = false }: { product: Product; eager?: boolean }) {
  const { enriched, add, setQty, limitUsed } = useCart();
  const orderable = isOrderable(product);
  // Products with a pack price get a size dropdown; the rest sell as they are.
  const options = packOptions(product);
  const [pack, setPack] = useState<PackSize | null>(null);
  const option = options.find((o) => o.size === pack) ?? options[0];
  // The card counts this size whether pre-sliced or not (slicing is chosen in the cart); it adds them unsliced, and
  // takes one off the unsliced line first.
  const lines = enriched.filter((i) => i.productId === product.id && i.pack === option.size);
  const inCart = lines.reduce((n, i) => n + i.qty, 0);
  const takeFrom = lines.find((i) => !i.sliced) ?? lines[0];
  // Another of this size wouldn't fit in the most left on any one day.
  const atLimit = limitUsed(product.id) + option.limitUnits > product.remaining;
  const name = packName(product, option.size);

  return (
    <div
      className="flex flex-col rounded-2xl overflow-hidden bg-white shadow-sm transition-all"
      style={{ border: "1px solid var(--border)", opacity: orderable ? 1 : 0.6 }}
    >
      <div className="relative">
        <ProductImage product={product} eager={eager} />
        {!orderable && (
          <span
            className="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-semibold text-white"
            style={{ backgroundColor: "var(--charcoal)", fontFamily: "var(--font-quicksand), sans-serif" }}
          >
            Sold out
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-5">
        <h3 className="text-xl mb-1" style={{ color: "var(--charcoal)" }}>
          {product.name}
        </h3>
        <p className="text-sm leading-relaxed mb-4 flex-1" style={{ color: "var(--text-light)" }}>
          {product.description}
        </p>

        {options.length > 1 && (
          <label className="block mb-4">
            <span className="block text-sm font-semibold mb-1" style={{ color: "var(--charcoal)" }}>
              Size
            </span>
            <select
              value={option.size ?? ""}
              onChange={(e) => setPack(asPackSize(Number(e.target.value)))}
              disabled={!orderable}
              className="w-full rounded-lg px-3 py-2.5 text-base bg-white focus:outline-none"
              style={{ border: "1px solid var(--border)", color: "var(--charcoal)" }}
            >
              {options.map((o) => (
                <option key={o.label} value={o.size ?? ""}>
                  {o.label} — {formatCents(o.priceCents)}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex items-center justify-between mt-auto">
          <span
            className="text-lg font-semibold"
            style={{ fontFamily: "var(--font-quicksand), sans-serif", color: "var(--sage-deep)" }}
          >
            {formatCents(option.priceCents)}
          </span>

          {!orderable ? (
            <span className="text-sm" style={{ color: "var(--text-light)" }}>
              Unavailable
            </span>
          ) : inCart === 0 ? (
            <button
              onClick={() => add(product.id, option.size, false)}
              disabled={atLimit}
              className="btn-primary"
              style={{ padding: "0.55rem 1.4rem", fontSize: "0.95rem", opacity: atLimit ? 0.5 : 1, cursor: atLimit ? "not-allowed" : "pointer" }}
            >
              Add
            </button>
          ) : (
            <div
              className="flex items-center gap-3 rounded-full px-2 py-1"
              style={{ border: "1px solid var(--border)", backgroundColor: "var(--cream)" }}
            >
              <button
                onClick={() => takeFrom && setQty(product.id, option.size, takeFrom.sliced, takeFrom.qty - 1)}
                aria-label={`Remove one ${name}`}
                className="w-8 h-8 rounded-full flex items-center justify-center text-lg leading-none transition-colors"
                style={{ color: "var(--sage-deep)" }}
              >
                −
              </button>
              <span className="w-5 text-center font-semibold" style={{ color: "var(--charcoal)" }}>
                {inCart}
              </span>
              <button
                onClick={() => add(product.id, option.size, false)}
                disabled={atLimit}
                aria-label={`Add one ${name}`}
                className="w-8 h-8 rounded-full flex items-center justify-center text-lg leading-none transition-colors"
                style={{ color: atLimit ? "var(--border)" : "var(--sage-deep)", cursor: atLimit ? "not-allowed" : "pointer" }}
              >
                +
              </button>
            </div>
          )}
        </div>

        {orderable && atLimit && (
          <p className="text-xs mt-2 text-right" style={{ color: "var(--gold-deep)" }}>
            {product.remaining > limitUsed(product.id)
              ? `Not enough left on any one day for a ${option.label}`
              : "That’s the most we can bake for one day"}
          </p>
        )}
      </div>
    </div>
  );
}
