// The loaves that can still be baked, for the first days they can be ordered for.

import { addDays, HOURS_A_DAY } from "@/lib/dates";
import { bookingWindow, orderLeadTimeHours } from "@/lib/fulfillment";
import { leftOn, type Shop } from "@/lib/inventory";
import { type Bread, type Ingredient, lookOf } from "@/lib/looks";
import type { ShopConfig } from "@/lib/shop-config";

export const RACK_DAYS = 4;

export type RackLoaf = { id: string; name: string; picture: Bread; baked: Ingredient[]; left: Record<string, number> };
export type RackStock = { config: ShopConfig; leadHours: number; days: string[]; loaves: RackLoaf[] };

/** Nothing while ordering is paused, or when there's no bread to order. */
export function rackStock({ config, products, booked }: Shop, now: Date): RackStock | null {
  const breads = products.flatMap((p) => {
    const look = lookOf(p.id);
    return p.available && look?.kind === "loaf" ? [{ product: p, look }] : [];
  });
  if (!config.acceptingOrders || !breads.length) return null;
  const leadHours = orderLeadTimeHours(config, breads.map((b) => b.product));
  const { first } = bookingWindow(config, now, leadHours);
  // One more than it shows: the first goes when the cutoff passes with the page open.
  const days = Array.from({ length: RACK_DAYS + 1 }, (_, i) => addDays(first, i));
  return {
    config,
    leadHours,
    days,
    loaves: breads.map(({ product, look }) => ({ id: product.id, name: product.name, picture: look.picture, baked: look.baked, left: Object.fromEntries(days.map((day) => [day, leftOn(booked, product, day)])) })),
  };
}

/** The last day to order, for a day it's wanted. */
export const lastDayToOrder = ({ defaultLeadTimeHours }: ShopConfig, leadHours: number, day: string): string => addDays(day, -1 - Math.max(0, Math.round((leadHours - defaultLeadTimeHours) / HOURS_A_DAY)));
