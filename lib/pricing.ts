// What an order costs: worked out here alone, for the page and for the checkout, from the shop's own prices.
// A coupon takes off the products only, never the delivery; free delivery goes by the products before it. No sales tax.

import { asPackSize, getProduct, packName, packOption, piecesIn, type PackOption, type PackSize, type Product, type Shop } from "@/lib/inventory";
import type { ShopConfig } from "@/lib/shop-config";
import type { FulfillmentMethod, PaymentMethod } from "@/lib/fulfillment";

/** 100%, in basis points. */
const WHOLE_BPS = 10_000;

/** `pack`: null for the regular one. */
export type CartLine = { productId: string; qty: number; pack: PackSize | null; sliced: boolean };

export type PricedLine = {
  productId: string;
  /** The product's name with its pack, e.g. "Sugar Sourdough Cookies (12-Pack)", and ", pre-sliced" when it is. */
  name: string;
  pack: PackSize | null;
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
export function slicingCentsFor(config: ShopConfig, product: Product, option: PackOption, qty: number, sliced: boolean): number {
  if (!sliced || !product.canSlice) return 0;
  return config.slicingFeeCents * piecesIn(product, option) * qty;
}

export type CouponMatch = {
  code: string;
  kind: "percent" | "fixed";
  /** Percent off in basis points (kind = "percent"). */
  bps: number;
  /** Dollar amount off in cents (kind = "fixed"). */
  amountCents: number;
};

export function normalizeCode(code?: string | null): string {
  return (code ?? "").trim().toUpperCase();
}

/** A coupon's amount off the products' subtotal (never more than the subtotal). */
function couponDiscountFor(coupon: CouponMatch | null, subtotalCents: number): number {
  if (!coupon) return 0;
  const off = coupon.kind === "fixed" ? coupon.amountCents : Math.round((subtotalCents * coupon.bps) / WHOLE_BPS);
  return Math.max(0, Math.min(subtotalCents, off));
}

export type OrderTotals = {
  subtotalCents: number;
  discountCents: number;
  deliveryFeeCents: number;
  cardSurchargeCents: number;
  totalCents: number;
};

export type PricedOrder = OrderTotals & {
  lines: PricedLine[];
  couponCode: string | null;
};

function deliveryFeeFor(config: ShopConfig, method: FulfillmentMethod, subtotalCents: number): number {
  if (method !== "delivery") return 0;
  if (subtotalCents >= config.freeDeliveryThresholdCents) return 0;
  return config.deliveryFeeCents;
}

function cardSurchargeFor(config: ShopConfig, baseCents: number, payment: PaymentMethod): number {
  if (payment !== "card") return 0;
  return Math.round((baseCents * config.cardSurchargeBps) / WHOLE_BPS);
}

/** Only the money: what can't be sold is left out here, and refused by the checkout. */
export function computeOrder(
  shop: Shop,
  lines: CartLine[],
  method: FulfillmentMethod,
  payment: PaymentMethod,
  coupon: CouponMatch | null,
): PricedOrder {
  const priced: PricedLine[] = [];
  let subtotalCents = 0;

  for (const line of lines) {
    const product = getProduct(shop, line.productId);
    if (!product) continue;
    const pack = asPackSize(line.pack);
    const option = packOption(product, pack);
    if (!option) continue;
    const qty = Math.floor(line.qty);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    const sliced = line.sliced && product.canSlice;
    const slicingCents = slicingCentsFor(shop.config, product, option, qty, sliced);
    const lineTotalCents = option.priceCents * qty + slicingCents;
    subtotalCents += lineTotalCents;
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
    subtotalCents,
    discountCents,
    couponCode: discountCents > 0 ? coupon!.code : null,
    deliveryFeeCents,
    cardSurchargeCents,
    totalCents,
  };
}
