// Order pricing — the single source of truth for order math, used by both the
// checkout preview (client) and the server checkout. Prices come from the shop
// loaded from the database, never from the client, so client and server agree.
//
// Rules:
//   • Delivery fee: flat, delivery orders only. Pickup is free. Waived when the
//     subtotal reaches the free-delivery amount.
//   • Card surcharge: cardSurchargeBps of (subtotal + delivery fee). Cash = none.
//   • Coupon: a percentage or dollar amount off the products only (never the
//     delivery fee), applied before the card surcharge. Free delivery still
//     goes by the products' price before the coupon.
//   • Pre-slicing (a product that offers it): the shop's slicing price for each
//     loaf in the line, a 2-pack counting 2. Part of the line's total and the
//     subtotal, like the bread itself.
//   • No sales tax.

import { asPackSize, getProduct, packName, packOption, piecesIn, type PackOption, type PackSize, type Product, type Shop } from "@/lib/inventory";
import type { ShopConfig } from "@/lib/shop-config";
import type { FulfillmentMethod, PaymentMethod } from "@/lib/fulfillment";

/** `pack`: 6 or 12 for a bigger pack; omitted/null for the regular one. `sliced`: pre-sliced (products that offer it). */
export type CartLine = { productId: string; qty: number; pack?: PackSize | null; sliced?: boolean };

export type PricedLine = {
  productId: string;
  /** The product's name with its pack, e.g. "Sugar Sourdough Cookies (12-Pack)", and ", pre-sliced" when it is. */
  name: string;
  pack: PackSize | null;
  /** Pre-sliced at the customer's request. */
  sliced: boolean;
  unitPriceCents: number;
  qty: number;
  /** How much of the product's daily limit the line takes. */
  limitUnits: number;
  /** What slicing adds to the line (in lineTotalCents). */
  slicingCents: number;
  lineTotalCents: number;
};

/** What pre-slicing a line costs: the shop's price for each loaf in it, or 0 when it isn't sliced or can't be. */
export function slicingCentsFor(config: ShopConfig, product: Product, option: PackOption, qty: number, sliced: boolean | undefined): number {
  if (!sliced || !product.canSlice) return 0;
  return config.slicingFeeCents * piecesIn(product, option) * qty;
}

/** An active coupon, as checkout matched it (lib/coupons.ts). */
export type CouponMatch = {
  code: string;
  kind: "percent" | "fixed";
  /** Percent off in basis points (kind = "percent"). */
  bps: number;
  /** Dollar amount off in cents (kind = "fixed"). */
  amountCents: number;
};

/** A code the way it's matched: trimmed and uppercased. */
export function normalizeCode(code?: string | null): string {
  return (code ?? "").trim().toUpperCase();
}

/** A coupon's amount off the products' subtotal (never more than the subtotal). */
export function couponDiscountFor(coupon: CouponMatch | null | undefined, subtotalCents: number): number {
  if (!coupon) return 0;
  const off = coupon.kind === "fixed" ? coupon.amountCents : Math.round((subtotalCents * coupon.bps) / 10000);
  return Math.max(0, Math.min(subtotalCents, off));
}

export type OrderTotals = {
  subtotalCents: number;
  /** The coupon's amount off the products. */
  discountCents: number;
  deliveryFeeCents: number;
  cardSurchargeCents: number;
  totalCents: number;
};

export type PricedOrder = OrderTotals & {
  lines: PricedLine[];
  itemCount: number;
  /** The code that gave the discount, or null. */
  couponCode: string | null;
};

/**
 * Delivery fee for a method + subtotal: the flat fee for delivery, nothing for
 * pickup, and nothing once the subtotal reaches the free-delivery threshold.
 */
export function deliveryFeeFor(config: ShopConfig, method: FulfillmentMethod, subtotalCents: number): number {
  if (method !== "delivery") return 0;
  if (subtotalCents >= config.freeDeliveryThresholdCents) return 0;
  return config.deliveryFeeCents;
}

/** Card surcharge on a base amount (0 for cash). */
export function cardSurchargeFor(config: ShopConfig, baseCents: number, payment: PaymentMethod): number {
  if (payment !== "card") return 0;
  return Math.round((baseCents * config.cardSurchargeBps) / 10000);
}

/**
 * Price a cart. Unknown products, packs a product isn't sold in, and
 * non-positive quantities are skipped here — availability, daily limits, and the
 * accepting-orders switch are enforced separately at checkout; this function
 * only does the money.
 */
export function computeOrder(
  shop: Shop,
  lines: CartLine[],
  method: FulfillmentMethod,
  payment: PaymentMethod,
  coupon: CouponMatch | null = null,
): PricedOrder {
  const priced: PricedLine[] = [];
  let subtotalCents = 0;
  let itemCount = 0;

  for (const line of lines) {
    const product = getProduct(shop, line.productId);
    if (!product) continue;
    const pack = asPackSize(line.pack);
    const option = packOption(product, pack);
    if (!option) continue;
    const qty = Math.floor(line.qty);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    const sliced = line.sliced === true && product.canSlice;
    const slicingCents = slicingCentsFor(shop.config, product, option, qty, sliced);
    const lineTotalCents = option.priceCents * qty + slicingCents;
    subtotalCents += lineTotalCents;
    itemCount += qty;
    priced.push({
      productId: product.id,
      name: packName(product, pack, sliced),
      pack,
      sliced,
      unitPriceCents: option.priceCents,
      qty,
      limitUnits: option.limitUnits * qty,
      slicingCents,
      lineTotalCents,
    });
  }

  const deliveryFeeCents = deliveryFeeFor(shop.config, method, subtotalCents);
  const discountCents = couponDiscountFor(coupon, subtotalCents);
  const cardSurchargeCents = cardSurchargeFor(shop.config, subtotalCents - discountCents + deliveryFeeCents, payment);
  const totalCents = subtotalCents - discountCents + deliveryFeeCents + cardSurchargeCents;

  return {
    lines: priced,
    itemCount,
    subtotalCents,
    discountCents,
    couponCode: discountCents > 0 ? coupon!.code : null,
    deliveryFeeCents,
    cardSurchargeCents,
    totalCents,
  };
}
