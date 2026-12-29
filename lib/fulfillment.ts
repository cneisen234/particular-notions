// How an order is received and paid, and the days it can be for, by the shop's settings. Both the page and the checkout use it.

import { addDays, HOURS_A_DAY, nowIn } from "@/lib/dates";
import type { Product } from "@/lib/inventory";
import type { ShopConfig } from "@/lib/shop-config";

export const FULFILLMENT_METHODS = ["pickup", "delivery"] as const;
export type FulfillmentMethod = (typeof FULFILLMENT_METHODS)[number];
export type PaymentMethod = "card" | "cash";

export const FULFILLMENT_LABELS: Record<FulfillmentMethod, string> = { pickup: "Pickup", delivery: "Local delivery" };

/** What each is called where only the day or the place matters. */
export const SHORT_LABELS: Record<FulfillmentMethod, string> = { pickup: "Pickup", delivery: "Delivery" };

/** Where cash is paid. */
export const HANDOVER = "pickup/delivery";
export const CASH_WORDS = `cash at ${HANDOVER}`;

export const paymentMethods = ({ payments }: ShopConfig): PaymentMethod[] => (["card", "cash"] as const).filter((m) => payments[m]);

/** "card, or cash at pickup/delivery" */
export const payWays = (config: ShopConfig) => paymentMethods(config).map((m) => (m === "card" ? "card" : CASH_WORDS)).join(", or ");

/** Every product shares one last day: this many past the shop's own earliest. */
export const BOOKING_WINDOW_DAYS = 90;

/** The notice a product needs, in hours. */
export const leadTimeHours = (config: ShopConfig, p: Pick<Product, "leadTimeHours">): number => p.leadTimeHours ?? config.defaultLeadTimeHours;

/** An order needs as much notice as the slowest thing in it. */
export const orderLeadTimeHours = (config: ShopConfig, products: Pick<Product, "leadTimeHours">[]): number =>
  Math.max(config.defaultLeadTimeHours, ...products.map((p) => leadTimeHours(config, p)));

/** By the bakery's clock: tomorrow, or the day after once the day's cutoff has passed, and a day later for each extra day of notice. */
function earliestDay(config: ShopConfig, now: Date, leadHours: number): { day: string; afterCutoff: boolean } {
  const { day, hour } = nowIn(config.timeZone, now);
  const afterCutoff = hour >= config.orderCutoffHour;
  const extraDays = Math.max(0, Math.round((leadHours - config.defaultLeadTimeHours) / HOURS_A_DAY));
  return { day: addDays(day, (afterCutoff ? 2 : 1) + extraDays), afterCutoff };
}

/** The days an order that needs this much notice can be for, from and to. */
export function bookingWindow(config: ShopConfig, now: Date, leadHours: number): { first: string; last: string; afterCutoff: boolean } {
  const { day: first, afterCutoff } = earliestDay(config, now, leadHours);
  return { first, last: addDays(earliestDay(config, now, config.defaultLeadTimeHours).day, BOOKING_WINDOW_DAYS), afterCutoff };
}
