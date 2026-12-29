// The shop, read from its database for each request.

import "server-only";
import { and, asc, between, eq, notInArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories, deliveryTowns, orderItems, orders, products, settings } from "@/lib/db/schema";
import { addDays } from "@/lib/dates";
import { bookingWindow, leadTimeHours } from "@/lib/fulfillment";
import { leftOn, type Shop } from "@/lib/inventory";
import type { ShopConfig } from "@/lib/shop-config";

type Db = typeof db;
/** A transaction or the shared client (the checkout counts inside its transaction). */
type Reader = Pick<Db, "select">;

/** Orders that don't hold any of a day's limit. */
const NOT_COUNTED = ["cancelled", "refunded"] as const;

export async function getShopConfig(r: Reader = db): Promise<ShopConfig> {
  const [[found], towns] = await Promise.all([
    r
      .select({
        acceptingOrders: settings.acceptingOrders,
        pausedMessage: settings.pausedMessage,
        deliveryFeeCents: settings.deliveryFeeCents,
        freeDeliveryThresholdCents: settings.freeDeliveryThresholdCents,
        cardSurchargeBps: settings.cardSurchargeBps,
        orderCutoffHour: settings.orderCutoffHour,
        timeZone: settings.timeZone,
        defaultLeadTimeHours: settings.defaultLeadTimeHours,
        slicingFeeCents: settings.slicingFeeCents,
        pickup: { label: settings.pickupLabel, addressLine: settings.pickupAddressLine, city: settings.pickupCity, state: settings.pickupState, zip: settings.pickupZip },
        payments: { card: settings.cardPayments, cash: settings.cashPayments },
        deliveryState: settings.deliveryState,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .limit(1),
    r.select({ city: deliveryTowns.city, zip: deliveryTowns.zip }).from(deliveryTowns).orderBy(asc(deliveryTowns.sortOrder), asc(deliveryTowns.city)),
  ]);
  if (!found) throw new Error("The shop's settings row is missing (run the migrations).");
  const { deliveryState, ...config } = found;
  return { ...config, delivery: { state: deliveryState, cities: towns.map((t) => t.city), zips: towns.map((t) => t.zip) } };
}

/** How much of each product's daily limit is ordered for each day, first to last. Keyed `${productId}|${YYYY-MM-DD}`. */
async function orderedBetween(first: string, last: string, r: Reader): Promise<Shop["booked"]> {
  const rows = await r
    .select({ productId: orderItems.productId, day: orders.fulfillmentDate, qty: sql<number>`sum(coalesce(${orderItems.dailyLimitUsed}, ${orderItems.qty}))::int` })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(and(between(orders.fulfillmentDate, first, last), notInArray(orders.status, [...NOT_COUNTED])))
    .groupBy(orderItems.productId, orders.fulfillmentDate);
  return Object.fromEntries(rows.filter((row) => row.productId && row.qty > 0).map((row) => [`${row.productId}|${row.day}`, row.qty]));
}

/** The whole shop. Each product's `remaining`: the most left on any day it can be booked for. */
export async function getShop(now = new Date(), r: Reader = db): Promise<Shop> {
  const [config, cats, prods] = await Promise.all([
    getShopConfig(r),
    r.select({ id: categories.id, name: categories.name, description: categories.description }).from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)),
    r
      .select({
        id: products.id,
        name: products.name,
        description: products.description,
        category: products.categoryId,
        priceCents: products.priceCents,
        dailyLimit: products.dailyLimit,
        available: products.available,
        leadTimeHours: products.leadTimeHours,
        imageUrl: products.imageUrl,
        packSize: products.packSize,
        twoPackPriceCents: products.twoPackPriceCents,
        fourPackPriceCents: products.fourPackPriceCents,
        sixPackPriceCents: products.sixPackPriceCents,
        twelvePackPriceCents: products.twelvePackPriceCents,
        canSlice: products.canSlice,
      })
      .from(products)
      .orderBy(asc(products.sortOrder), asc(products.name)),
  ]);
  const shopWindow = bookingWindow(config, now, config.defaultLeadTimeHours);
  const booked = await orderedBetween(shopWindow.first, shopWindow.last, r);
  const bestDay = (p: (typeof prods)[number]) => {
    const { first, last } = bookingWindow(config, now, leadTimeHours(config, p));
    let best = 0;
    for (let day = first; day <= last && best < p.dailyLimit; day = addDays(day, 1)) {
      best = Math.max(best, leftOn(booked, p, day));
    }
    return best;
  };
  return { config, categories: cats, products: prods.map((p) => ({ ...p, remaining: bestDay(p) })), booked };
}
