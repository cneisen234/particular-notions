// What a customer types, and what's wrong with it, by box: the same rules at the box and on the server.

import type { ShopConfig } from "@/lib/shop-config";
import type { FulfillmentMethod } from "@/lib/fulfillment";

export type Problems = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOST = { name: 100, email: 254, phone: 40, line1: 200, line2: 100, note: 1000, message: 5000 } as const;

/** A value from a browser as clean text: "" when it isn't text at all. */
export const typed = (v: unknown): string => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim() : "");

function check(values: Partial<Record<keyof typeof MOST, string>>, needed: Problems): Problems {
  const problems: Problems = {};
  for (const [box, missing] of Object.entries(needed)) if (!typed(values[box as keyof typeof MOST])) problems[box] = missing;
  if (!problems.email && !EMAIL.test(typed(values.email))) problems.email = "Enter an email address, like name@example.com.";
  for (const [box, most] of Object.entries(MOST)) {
    const over = typed(values[box as keyof typeof MOST]).length - most;
    if (over > 0) problems[box] = `Shorten this by ${over} ${over === 1 ? "character" : "characters"}.`;
  }
  return problems;
}

export const CONTACT_TOPICS = ["A question about my order", "Pickup or delivery", "Ingredients or allergies", "Something else"] as const;

export type Contact = { name: string; email: string; phone: string; topic: string; message: string };

export const contactProblems = (c: Contact): Problems =>
  check(c, { name: "Enter your name.", email: "Enter your email, so I can answer.", message: "Write your message." });

export const BAD_COUPON = "That code isn’t valid. Remove it to place your order.";

export type OrderDetails = { name: string; email: string; phone: string; note: string; line1: string; line2: string; city: string; zip: string };

export function orderProblems({ delivery }: ShopConfig, method: FulfillmentMethod, d: OrderDetails): Problems {
  const needed: Problems = { name: "Enter your name.", email: "Enter your email, so we can send your confirmation." };
  if (method === "pickup") return check({ name: d.name, email: d.email, phone: d.phone, note: d.note }, needed);
  const problems = check(d, { ...needed, line1: "Enter your street address." });
  if (!delivery.cities.some((c) => c.toLowerCase() === typed(d.city).toLowerCase())) problems.city = `We deliver to ${joinList(delivery.cities)}.`;
  if (!delivery.zips.includes(typed(d.zip).slice(0, 5))) problems.zip = `We deliver to ${joinList(delivery.zips)}.`;
  return problems;
}

/** "A", "A and B", "A, B, and C" */
export function joinList(items: string[]): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}
