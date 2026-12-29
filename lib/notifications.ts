// The shop's emails, through SendGrid. None of them throw: the order is placed by then (and a card charged), so trouble with
// an email must not make it look failed.

import "server-only";
import { COLORS } from "@/lib/colors";
import { SECOND } from "@/lib/dates";
import type { Contact } from "@/lib/details";
import { FULFILLMENT_LABELS, HANDOVER, type FulfillmentMethod, type PaymentMethod } from "@/lib/fulfillment";
import { SITE_NAME, SITE_URL } from "@/lib/megans-sourdough";
import { formatCents } from "@/lib/money";
import { siteEmailHeaders, type SiteEmailKind } from "@/lib/pilot-light";
import type { PickupLocation } from "@/lib/shop-config";

export type OrderNotice = {
  /** The number people see. */
  orderId: string;
  method: FulfillmentMethod;
  payment: PaymentMethod;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  note: string | null;
  /** Where it's delivered; null when it's picked up. */
  address: { line1: string; line2: string | null; city: string; state: string; zip: string } | null;
  pickup: PickupLocation;
  lines: { name: string; qty: number; lineTotalCents: number }[];
  subtotalCents: number;
  discountCents: number;
  couponCode: string | null;
  deliveryFeeCents: number;
  cardSurchargeCents: number;
  totalCents: number;
  /** "Tuesday, September 9" */
  scheduleLabel: string;
};

const LOGO = `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr><td style="background-color:${COLORS.white};border-radius:14px;padding:10px 16px;">
      <img src="${SITE_URL}/logo-megans-sourdough.jpg" alt="${SITE_NAME}" width="180" style="display:block;width:180px;max-width:100%;height:auto;border:0;" />
    </td></tr></table>`;

/** What people type goes into an email as words, never as HTML. */
const safe = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** An email's frame, built of tables, since email programs know little else. `preheader`: what an inbox shows beside the subject. */
function shell(preheader: string, contentHtml: string): string {
  return `<div style="margin:0;padding:0;background-color:${COLORS.cream};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${COLORS.cream};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:${COLORS.white};border:1px solid ${COLORS.border};border-radius:16px;overflow:hidden;">
        <tr><td style="background-color:${COLORS.sageInk};padding:28px 32px;text-align:center;">
          ${LOGO}
          <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${COLORS.white};margin-top:10px;">Fresh sourdough, baked to order</div>
        </td></tr>
        <tr><td style="padding:32px;font-family:Arial,Helvetica,sans-serif;color:${COLORS.charcoal};line-height:1.5;">${contentHtml}</td></tr>
        <tr><td style="background-color:${COLORS.cream};padding:18px 32px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:${COLORS.muted};border-top:1px solid ${COLORS.border};">
          ${SITE_NAME} · Fairview, MI<br/><span style="color:${COLORS.gold};font-size:14px;">&#10022;</span>
        </td></tr>
      </table>
    </td></tr>
  </table>
</div>`;
}

/** A piece of an email, written for the text version and for the HTML one. */
type Part = { text: string; html: string };

const title = (words: string): Part => ({ text: words, html: `<h1 style="font-family:Georgia,'Times New Roman',serif;font-size:22px;color:${COLORS.sage};margin:0 0 8px;">${safe(words)}</h1>` });

const say = (words: string, quiet = false): Part => ({ text: words, html: `<p style="margin:0 0 12px;font-size:15px;${quiet ? `color:${COLORS.muted};` : ""}">${safe(words).replace(/\n/g, "<br/>")}</p>` });

/** "Pickup — ready Tuesday, December 29" */
const ready = (n: OrderNotice): Part => ({
  text: `${FULFILLMENT_LABELS[n.method]} — ready ${n.scheduleLabel}`,
  html: `<p style="margin:0 0 12px;font-size:15px;color:${COLORS.muted};">${FULFILLMENT_LABELS[n.method]} &mdash; ready <strong style="color:${COLORS.charcoal};">${n.scheduleLabel}</strong></p>`,
});

/** How it's paid, as a tag: sage for a card, gold for cash still to come. */
const paidTag = (n: OrderNotice): Part => ({
  text: paidHow(n),
  html: `<p style="margin:0 0 20px;"><span style="display:inline-block;background-color:${n.payment === "card" ? COLORS.sageSoft : COLORS.goldSoft};font-size:12px;font-weight:bold;padding:4px 12px;border-radius:999px;">${paidHow(n)}</span></p>`,
});

const box = (heading: string | null, words: string): Part => ({
  text: heading ? `${heading}: ${words}` : words,
  html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr><td style="background-color:${COLORS.cream};border:1px solid ${COLORS.border};border-radius:10px;padding:16px;font-size:14px;">${heading ? `<strong style="color:${COLORS.sageText};">${safe(heading)}</strong><br/>` : ""}${safe(words).replace(/\n/g, "<br/>")}</td></tr></table>`,
});

/** "Email: …" lines; what's empty is left out. */
function facts(rows: [label: string, value: string | null][]): Part {
  const given = rows.filter((r): r is [string, string] => Boolean(r[1]));
  const value = (v: string) => (v.includes("@") ? `<a href="mailto:${safe(v)}" style="color:${COLORS.sageText};">${safe(v)}</a>` : safe(v));
  return {
    text: given.map(([label, v]) => `${label}: ${v}`).join("\n"),
    html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:0 0 16px;">${given.map(([label, v]) => `<tr><td style="padding:3px 0;color:${COLORS.muted};width:80px;vertical-align:top;">${label}</td><td style="padding:3px 0;">${value(v)}</td></tr>`).join("")}</table>`,
  };
}

/** What was ordered and what it came to. */
function receipt(n: OrderNotice): Part {
  const items: [string, string][] = n.lines.map((l) => [`${l.qty} × ${l.name}`, formatCents(l.lineTotalCents)]);
  const sums: [string, string][] = [["Subtotal", formatCents(n.subtotalCents)]];
  if (n.discountCents > 0) sums.push([`Coupon (${n.couponCode})`, `-${formatCents(n.discountCents)}`]);
  if (n.deliveryFeeCents > 0) sums.push(["Delivery fee", formatCents(n.deliveryFeeCents)]);
  if (n.cardSurchargeCents > 0) sums.push(["Card fee", formatCents(n.cardSurchargeCents)]);
  const row = ([label, amount]: [string, string], style = "font-size:15px;") => `<tr><td style="padding:6px 0;${style}">${safe(label)}</td><td style="padding:6px 0;text-align:right;white-space:nowrap;${style}">${amount}</td></tr>`;
  const table = (rows: string, style = "") => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${style}">${rows}</table>`;
  const total: [string, string] = ["Total", formatCents(n.totalCents)];
  return {
    text: [...items, ["", ""], ...sums, total].map(([label, amount]) => (label ? `${label} — ${amount}` : "")).join("\n"),
    html: table(items.map((i) => row(i)).join("")) + table(sums.map((s) => row(s)).join("") + row(total, "font-size:18px;font-weight:bold;"), `border-top:1px solid ${COLORS.border};margin:10px 0 12px;padding-top:8px;`),
  };
}

const where = (n: OrderNotice): [string, string] =>
  n.address
    ? ["Deliver to", `${n.address.line1}${n.address.line2 ? `, ${n.address.line2}` : ""}, ${n.address.city}, ${n.address.state} ${n.address.zip}`]
    : ["Pickup at", `${n.pickup.addressLine}, ${n.pickup.city}, ${n.pickup.state} ${n.pickup.zip}`];

const paidHow = (n: OrderNotice) => (n.payment === "card" ? "Paid by card" : `Cash at ${HANDOVER}`);

type Email = { /** Pilot Light sorts the shop's mail by it. */ kind: SiteEmailKind; to: string | undefined; subject: string; parts: Part[]; replyTo: string | undefined };

/** Says whether SendGrid took it. */
async function sendEmail({ kind, to, subject, parts, replyTo }: Email): Promise<boolean> {
  const apiKey = process.env.SENDGRID_API_KEY;
  const from = process.env.ORDER_FROM_EMAIL;
  if (!apiKey || !from || !to) {
    console.error(`[email] "${subject}" wasn't sent: an address or SendGrid's key isn't set up here.`);
    return false;
  }
  try {
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: to }] }],
        from: { email: from, name: SITE_NAME },
        ...(replyTo ? { reply_to: { email: replyTo } } : {}),
        subject,
        headers: siteEmailHeaders(kind),
        content: [
          { type: "text/plain", value: parts.map((p) => p.text).join("\n\n") },
          { type: "text/html", value: shell(safe(subject), parts.map((p) => p.html).join("")) },
        ],
      }),
      signal: AbortSignal.timeout(15 * SECOND),
    });
    if (!res.ok) console.error(`[email] SendGrid refused "${subject}": ${res.status}`);
    return res.ok;
  } catch (err) {
    console.error(`[email] "${subject}" couldn't be sent:`, err);
    return false;
  }
}

/** To the shop, and to the customer. */
export async function notifyNewOrder(n: OrderNotice): Promise<void> {
  await Promise.all([
    sendEmail({
      kind: "order_alert",
      to: process.env.ORDER_ALERT_EMAIL,
      subject: `New order #${n.orderId} — ${FULFILLMENT_LABELS[n.method]} (${paidHow(n)})`,
      parts: [title(`New order #${n.orderId}`), ready(n), paidTag(n), facts([["Customer", n.customerName], ["Email", n.customerEmail], ["Phone", n.customerPhone], where(n), ["Note", n.note]]), receipt(n)],
      replyTo: n.customerEmail,
    }),
    sendEmail({
      kind: "order_confirmation",
      to: n.customerEmail,
      subject: `Your Megan's Sourdough order #${n.orderId}`,
      parts: [
        title(`Thanks for your order, ${n.customerName}!`),
        say(`Order #${n.orderId}`),
        ready(n),
        receipt(n),
        say(n.payment === "cash" ? `Please have ${formatCents(n.totalCents)} in cash ready at ${n.method === "delivery" ? "delivery" : "pickup"}.` : `Your card was charged ${formatCents(n.totalCents)}.`),
        n.method === "delivery" ? box("Delivering to", `${where(n)[1]}\nWe'll email you to confirm a time.`) : box("Pickup address", where(n)[1]),
        ...(n.note ? [say(`Your note: ${n.note}`, true)] : []),
        say(`With love,\n${SITE_NAME}`, true),
      ],
      replyTo: process.env.CUSTOMER_REPLY_TO_EMAIL,
    }),
  ]);
}

/** Square never said whether an order's card was charged: only the shop can look. */
export async function notifyUnclearPayment(n: OrderNotice): Promise<void> {
  const words = `Check the payment for order #${n.orderId}`;
  await sendEmail({
    kind: "order_alert",
    to: process.env.ORDER_ALERT_EMAIL,
    subject: words,
    parts: [
      title(words),
      say(`${n.customerName} ordered for ${n.scheduleLabel}, but Square didn't confirm the card payment of ${formatCents(n.totalCents)}.`),
      say("Look for it in Square before you make this order. If the payment is there, the order is paid. If it isn't, nothing was charged."),
      facts([["Email", n.customerEmail], ["Phone", n.customerPhone]]),
    ],
    replyTo: n.customerEmail,
  });
}

/** A visitor's message, to the shop, whose answer goes to the visitor. Says whether it went out. */
export async function notifyContactMessage(m: Contact): Promise<boolean> {
  return sendEmail({
    kind: "contact_form",
    to: process.env.ORDER_ALERT_EMAIL,
    subject: `New message from ${m.name} — ${m.topic}`,
    parts: [title(`New message from ${m.name}`), facts([["Email", m.email], ["Phone", m.phone], ["About", m.topic]]), box(null, m.message), say(`Reply to this email to answer ${m.name}.`, true)],
    replyTo: m.email,
  });
}
