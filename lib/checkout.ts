// Checkout: priced and checked against the shop in the database (never trusting the browser's money), saved, then
// charged for card orders (cash orders are saved unpaid), then told to the shop and the customer.

import "server-only";
import { after } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderItems, orders, payments } from "@/lib/db/schema";
import { squareAccount } from "@/lib/square";
import { getShop, getShopConfig } from "@/lib/shop";
import { asPackSize, cartUnits, getProduct, isOrderable, leftOn, packOption, shortOn, type Shop } from "@/lib/inventory";
import { computeOrder, normalizeCode, type CartLine } from "@/lib/pricing";
import { couponForCode } from "@/lib/coupons";
import { dayLabel, isDay, SECOND } from "@/lib/dates";
import { BAD_COUPON, joinList, orderProblems, typed, type OrderDetails } from "@/lib/details";
import { bookingWindow, orderLeadTimeHours, paymentMethods, type FulfillmentMethod, type PaymentMethod } from "@/lib/fulfillment";
import { notifyNewOrder, notifyUnclearPayment, type OrderNotice } from "@/lib/notifications";
import { chargeWithSquare, notifyChange, type SquareCharge } from "@/lib/pilot-light";
import { formatCents } from "@/lib/money";
import type { Refused } from "@/lib/refuse";

/** The database's name for "someone is ordering". */
const ORDER_LOCK = 72_014_001;
const START_OVER = "Refresh the page and place your order again.";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** What the browser sends. Nothing in it is taken as true. */
export type CheckoutInput = OrderDetails & {
  /** The order's id: the same until it has a clear answer, so a second press is the same order. */
  id: string;
  lines: CartLine[];
  method: FulfillmentMethod;
  payment: PaymentMethod;
  /** YYYY-MM-DD */
  day: string;
  /** The card, from Square's own form. */
  sourceId?: string;
  couponCode: string;
  /** The total on the page when the button was pressed. Only compared, never charged. */
  totalCents: number;
};

/** Nothing was saved or charged. */
export class OrderRefused extends Error {
  constructor(
    message: string,
    readonly more: Pick<Refused, "problems" | "refresh"> = {},
  ) {
    super(message);
  }
}

/** The money may have been taken. The same order sent again tells, and never charges twice. */
export class PaymentUnclear extends Error {
  constructor() {
    super("We couldn't tell if your payment went through. Press the button again: you won't be charged twice. If it went through, you'll also get an email.");
  }
}

function readInput(body: Partial<Record<keyof CheckoutInput, unknown>>): CheckoutInput {
  const text = (name: keyof CheckoutInput) => typed(body[name]);
  if (!UUID.test(text("id"))) throw new OrderRefused(START_OVER, { refresh: true });
  return {
    id: text("id").toLowerCase(),
    lines: (Array.isArray(body.lines) ? body.lines : []).map((l) => ({ productId: typed(l?.productId), pack: asPackSize(l?.pack), sliced: l?.sliced === true, qty: Number(l?.qty) })),
    method: body.method === "delivery" ? "delivery" : "pickup",
    payment: body.payment === "card" ? "card" : "cash",
    day: text("day"),
    sourceId: text("sourceId") || undefined,
    couponCode: normalizeCode(text("couponCode")),
    totalCents: Number(body.totalCents),
    name: text("name"),
    email: text("email").toLowerCase(),
    phone: text("phone"),
    note: text("note"),
    line1: text("line1"),
    line2: text("line2"),
    city: text("city"),
    zip: text("zip").slice(0, 5),
  };
}

/** Everything the page checked, checked again with the shop as it is now. */
function checkOrder(shop: Shop, input: CheckoutInput, now: Date): void {
  const { config } = shop;
  if (!config.acceptingOrders) throw new OrderRefused(config.pausedMessage);
  if (!input.lines.length) throw new OrderRefused("Your cart is empty.");

  const wrong = new Set<string>();
  const products = input.lines.flatMap((line) => {
    const product = getProduct(shop, line.productId);
    if (!product) wrong.add("Something in your cart isn't sold anymore. Please take it out.");
    else if (!Number.isInteger(line.qty) || line.qty <= 0) wrong.add(`Choose an amount for ${product.name}.`);
    else if (!isOrderable(product)) wrong.add(`${product.name} is sold out.`);
    else if (!packOption(product, line.pack)) wrong.add(`${product.name} isn't sold in that size anymore.`);
    // Switched off since it went in the cart: never charged for, never sliced unasked.
    else if (line.sliced && !product.canSlice) wrong.add(`${product.name} can't be pre-sliced anymore. Please turn that off in your cart.`);
    return product ?? [];
  });
  if (!paymentMethods(config).includes(input.payment)) wrong.add("Choose another way to pay.");
  if (input.payment === "card" && !input.sourceId) wrong.add("Enter your card again.");
  if (wrong.size) throw new OrderRefused([...wrong].join(" "));

  const problems = orderProblems(config, input.method, input);
  const { first, last } = bookingWindow(config, now, orderLeadTimeHours(config, products));
  if (!isDay(input.day) || input.day < first || input.day > last) problems.day = "That day isn't open for this order anymore. Please pick another day.";
  else {
    const short = shortOn(shop, cartUnits(shop, input.lines), input.day).map((p) => `${p.name} (${leftOn(shop.booked, p, input.day)} left)`);
    if (short.length) problems.day = `Not enough left for ${dayLabel(input.day)}: ${joinList(short)}. Please pick another day or take fewer.`;
  }
  if (Object.keys(problems).length) throw new OrderRefused("Some boxes need attention.", { problems });
}

export type PlacedOrder = Pick<OrderNotice, "orderId" | "method" | "payment" | "totalCents" | "scheduleLabel" | "customerName">;

/** When an unclear payment is asked about again, once the page has its answer. */
const ASK_AGAIN_AFTER = [5 * SECOND, 30 * SECOND];

/** Saved with its payment pending, holding its share of the day's limits. False when this order is here already (pressed again). */
async function saveOrder(input: CheckoutInput): Promise<boolean> {
  const { id, email, method, payment, day } = input;
  return db.transaction(async (tx) => {
    // One order at a time, so two can't both take the last loaf.
    await tx.execute(sql`select pg_advisory_xact_lock(${ORDER_LOCK})`);
    const [before] = await tx.select({ email: orders.customerEmail }).from(orders).where(eq(orders.id, id)).limit(1);
    if (before && before.email !== email) throw new OrderRefused(START_OVER, { refresh: true });
    if (before) return false;

    const now = new Date();
    const shop = await getShop(now, tx);
    checkOrder(shop, input, now);
    // Never charged without the discount they saw.
    const coupon = await couponForCode(input.couponCode, tx);
    if (input.couponCode && !coupon) throw new OrderRefused("Some boxes need attention.", { problems: { coupon: BAD_COUPON } });
    const totals = computeOrder(shop, input.lines, method, payment, coupon);
    if (!(totals.totalCents <= input.totalCents))
      throw new OrderRefused(`A price changed while you were ordering. Your total is now ${formatCents(totals.totalCents)}, and nothing was charged. Press the button again to order at that price.`);
    if (totals.totalCents <= 0) throw new OrderRefused("There's nothing to pay on this order. Please check your cart.");

    const { delivery } = shop.config;
    const address = method === "delivery" ? { addressLine1: input.line1, addressLine2: input.line2 || null, city: input.city, state: delivery.state, zip: input.zip } : {};
    await tx.insert(orders).values({
      ...address,
      id,
      // From its id, so a declined order tried again has the same number, and the same payment.
      shortId: id.slice(0, 8).toUpperCase(),
      method,
      fulfillmentDate: day,
      customerName: input.name,
      customerEmail: email,
      customerPhone: input.phone || null,
      note: input.note || null,
      subtotalCents: totals.subtotalCents,
      discountCents: totals.discountCents,
      couponCode: totals.couponCode,
      deliveryFeeCents: totals.deliveryFeeCents,
      cardSurchargeCents: totals.cardSurchargeCents,
      totalCents: totals.totalCents,
    });
    await tx.insert(orderItems).values(
      totals.lines.map((l) => ({
        orderId: id,
        productId: l.productId,
        productName: l.name,
        unitPriceCents: l.unitPriceCents,
        qty: l.qty,
        packSize: l.pack,
        dailyLimitUsed: l.limitUnits,
        sliced: l.sliced,
        slicingCents: l.slicingCents,
        lineTotalCents: l.lineTotalCents,
      })),
    );
    await tx.insert(payments).values({ orderId: id, method: payment, status: "pending", amountCents: totals.totalCents });
    return true;
  });
}

/** The order as it's saved, for its emails and the page. */
async function savedOrder(id: string): Promise<OrderNotice & { paid: boolean }> {
  const [[order], [payment], items, { pickup }] = await Promise.all([
    db
      .select({
        orderId: orders.shortId,
        method: orders.method,
        day: orders.fulfillmentDate,
        customerName: orders.customerName,
        customerEmail: orders.customerEmail,
        customerPhone: orders.customerPhone,
        note: orders.note,
        line1: orders.addressLine1,
        line2: orders.addressLine2,
        city: orders.city,
        state: orders.state,
        zip: orders.zip,
        subtotalCents: orders.subtotalCents,
        discountCents: orders.discountCents,
        couponCode: orders.couponCode,
        deliveryFeeCents: orders.deliveryFeeCents,
        cardSurchargeCents: orders.cardSurchargeCents,
        totalCents: orders.totalCents,
      })
      .from(orders)
      .where(eq(orders.id, id))
      .limit(1),
    db.select({ method: payments.method, status: payments.status }).from(payments).where(eq(payments.orderId, id)).limit(1),
    db
      .select({ name: orderItems.productName, slicingCents: orderItems.slicingCents, qty: orderItems.qty, lineTotalCents: orderItems.lineTotalCents })
      .from(orderItems)
      .where(eq(orderItems.orderId, id))
      .orderBy(asc(orderItems.productName)),
    getShopConfig(),
  ]);
  if (!order || !payment) throw new Error(`Order ${id} is gone.`);
  const { day, line1, line2, city, state, zip, ...rest } = order;
  return {
    ...rest,
    payment: payment.method,
    paid: payment.status === "completed",
    address: line1 ? { line1, line2, city: city ?? "", state: state ?? "", zip: zip ?? "" } : null,
    // Pre-sliced: what slicing added, so the shop and the customer both see it.
    lines: items.map(({ slicingCents, name, ...l }) => ({ ...l, name: slicingCents > 0 ? `${name} (includes ${formatCents(slicingCents)} slicing)` : name })),
    scheduleLabel: dayLabel(day),
    pickup,
  };
}

/** The emails, and Pilot Light, which only looks when it's nudged. The order is placed whatever comes of these. */
async function tellEveryone(id: string, order: OrderNotice): Promise<void> {
  const pinged = notifyChange({ type: "order.placed", ref: { table: "orders", id }, key: `order:${id}` }).catch((err) =>
    console.error("[checkout] Pilot Light couldn't be updated about an order:", err),
  );
  await notifyNewOrder(order);
  await pinged;
}

/** Takes the order's card payment. Refused: the order didn't happen, so its items go back. */
async function pay(id: string, sourceId: string, order: OrderNotice): Promise<SquareCharge> {
  const charge = await chargeWithSquare(squareAccount(), { id, sourceId, amountCents: order.totalCents, note: `Megan's Sourdough order ${order.orderId} (${order.method})` });
  const pending = and(eq(payments.orderId, id), eq(payments.status, "pending"));
  if (charge.outcome === "refused") await db.delete(orders).where(eq(orders.id, id));
  if (charge.outcome === "paid") {
    const [first] = await db.update(payments).set({ status: "completed", squarePaymentId: charge.paymentId, updatedAt: new Date() }).where(pending).returning({ id: payments.id });
    if (first) await tellEveryone(id, order);
  }
  return charge;
}

/** Trouble writing it down after the money moved is no "no" either. */
const payOrUnknown = (...of: Parameters<typeof pay>): Promise<SquareCharge> =>
  pay(...of).catch((err) => {
    console.error("[checkout] A payment's outcome couldn't be saved:", err);
    return { outcome: "unknown" };
  });

/** Nobody may press again, so it's asked here too; still unknown, the shop looks in Square. */
async function askAgain(id: string, sourceId: string, order: OrderNotice): Promise<void> {
  for (const wait of ASK_AGAIN_AFTER) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    if ((await payOrUnknown(id, sourceId, order)).outcome !== "unknown") return;
  }
  await notifyUnclearPayment(order);
}

/** One checkout is one order and one payment, however often it's sent: its id says which. */
export async function placeOrder(body: Partial<Record<keyof CheckoutInput, unknown>>): Promise<PlacedOrder> {
  const input = readInput(body);
  const { id, sourceId } = input;
  const isNew = await saveOrder(input);
  const order = await savedOrder(id);
  if (order.payment === "cash") {
    if (isNew) await tellEveryone(id, order);
  } else if (!order.paid) {
    if (!sourceId) throw new OrderRefused("Enter your card again.");
    const charge = await payOrUnknown(id, sourceId, order);
    if (charge.outcome === "refused")
      throw new OrderRefused(charge.declined ? "Your card was declined, and nothing was charged. Check its details or use another card." : "The payment didn't go through, and nothing was charged. Please try again in a few minutes.");
    if (charge.outcome === "unknown") {
      after(() => askAgain(id, sourceId, order));
      throw new PaymentUnclear();
    }
  }
  const { orderId, method, payment, totalCents, scheduleLabel, customerName } = order;
  return { orderId, method, payment, totalCents, scheduleLabel, customerName };
}
