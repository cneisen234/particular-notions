"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { CheckoutInput, PlacedOrder } from "@/lib/checkout";
import { dayLabel } from "@/lib/dates";
import { BAD_COUPON, joinList, type OrderDetails, orderProblems, type Problems } from "@/lib/details";
import { FULFILLMENT_LABELS, FULFILLMENT_METHODS, type FulfillmentMethod, HANDOVER, type PaymentMethod, paymentMethods, SHORT_LABELS } from "@/lib/fulfillment";
import { formatCents, formatPercent } from "@/lib/money";
import { computeOrder, normalizeCode } from "@/lib/pricing";
import { sendForm } from "@/lib/send";
import { Button, TextLink } from "../Button";
import { Note } from "../Card";
import Choices from "../Choices";
import { ChoiceBox, Form, FormFoot, LongBox, RefreshButton, TextBox, useForm } from "../form";
import Icon from "../Icon";
import { Page } from "../Page";
import PageHead from "../PageHead";
import Title from "../Title";
import { useKept } from "../use-kept";
import { lineKey, useCart } from "./CartProvider";
import CheckoutCard from "./CheckoutCard";
import DoughBand, { PLACED } from "./DoughBand";
import FreeDelivery from "./FreeDelivery";
import SliceSwitch from "./SliceSwitch";
import { useBooking } from "./use-booking";
import { useCoupon } from "./use-coupon";
import { type SquareConfig, useSquareCard } from "./use-square-card";
import WhenCard from "./WhenCard";

type Typed = OrderDetails & { method: FulfillmentMethod; payment: PaymentMethod | null; coupon: string; day: string | null };
const START: Typed = { name: "", email: "", phone: "", note: "", line1: "", line2: "", city: "", zip: "", method: "pickup", payment: null, coupon: "", day: null };
const NOTHING_SENT = { order: null as CheckoutInput | null };

export default function CheckoutForm({ square }: { square: SquareConfig }) {
  const { shop, enriched, count, hydrated, clear } = useCart();
  const { config } = shop;
  const { delivery } = config;
  const router = useRouter();

  const ways = paymentMethods(config).filter((m) => m === "cash" || Boolean(square.appId && square.locationId));
  const [details, change] = useKept("megans-order", { ...START, city: delivery.cities[0] ?? "", zip: delivery.zips[0] ?? "" });
  const { method } = details;
  const payment = ways.find((m) => m === details.payment) ?? ways[0] ?? "cash";
  // An order that got no clear answer may have been charged: it's sent again just as it was, never as a new one.
  const [{ order: unanswered }, setUnanswered] = useKept("megans-order-sent", NOTHING_SENT);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [methodPicked, setMethodPicked] = useState(false);

  const isDelivery = method === "delivery";
  const isCard = payment === "card";
  const couponCode = normalizeCode(details.coupon);
  const coupon = useCoupon(couponCode);
  const booking = useBooking(details.day, (day) => change({ day }));
  const card = useSquareCard(square, ways.includes("card") && hydrated && !placed && count > 0);
  const totals = computeOrder(shop, enriched, method, payment, coupon ?? null);

  const problems: Problems = unanswered
    ? {}
    : {
        ...orderProblems(config, method, details),
        ...(couponCode && coupon === null ? { coupon: BAD_COUPON } : {}),
        ...(booking.day ? {} : { day: "No day we're taking orders for has room for everything in your cart. Try fewer of an item." }),
      };

  const form = useForm(problems, async () => {
    let order = unanswered;
    if (!order) {
      let sourceId: string | undefined;
      if (isCard) {
        if (card.loadError) return { ok: false, message: card.loadError, refresh: true };
        const typedCard = await card.tokenize();
        if ("error" in typedCard) return { ok: false, message: typedCard.error };
        sourceId = typedCard.token;
      }
      const lines = enriched.map(({ productId, pack, sliced, qty }) => ({ productId, pack, sliced, qty }));
      order = { ...details, id: crypto.randomUUID(), lines, payment, day: booking.day!, couponCode, totalCents: totals.totalCents, sourceId };
      setUnanswered({ order });
    }
    const answer = await sendForm<PlacedOrder>("/api/order/checkout", "checkout", order);
    if (!answer.ok) {
      if (answer.unclear) return { ...answer, message: `${answer.message} Your order can't be placed or charged twice.` };
      setUnanswered(NOTHING_SENT);
      // What's left may have changed since the page loaded.
      router.refresh();
      return answer;
    }
    setUnanswered(NOTHING_SENT);
    setPlaced(answer);
    change({ note: "", coupon: "", day: null });
    clear();
  });

  const doneRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!placed) return;
    window.scrollTo({ top: 0, behavior: "auto" });
    doneRef.current?.focus();
  }, [placed]);

  if (!hydrated) return <Plain title="Checkout">Loading your cart…</Plain>;

  const placedWords = placed && (
    <PageHead look="message" titleRef={doneRef} eyebrow="Order confirmed" title={`Thanks, ${placed.customerName}! 🎉`}>
      <p className="mb-2 text-charcoal">
        Order <strong>#{placed.orderId}</strong> — {formatCents(placed.totalCents)}
      </p>
      <p className="mb-6 text-base">
        {FULFILLMENT_LABELS[placed.method]} on <strong>{placed.scheduleLabel}</strong>.{placed.payment === "cash" ? ` Please have ${formatCents(placed.totalCents)} in cash ready.` : " Your card was charged."}{" "}
        We&apos;ll email your confirmation{placed.method === "delivery" ? " and reach out to confirm a delivery time." : " with the pickup address."}
      </p>
      <BackToMenu />
    </PageHead>
  );

  if (!placed && count === 0 && !unanswered)
    return (
      <Plain title="Your cart is empty">
        <BackToMenu />
      </Plain>
    );

  if (!placed && (!config.acceptingOrders || ways.length === 0))
    return (
      <Plain title="Ordering is paused">
        <p className="mb-6">{config.pausedMessage}</p>
        <BackToMenu />
      </Plain>
    );

  // What's already filled in counts as reached, and so does everything before the part someone is at.
  const detailsDone = !["name", "email", "phone", "line1", "city", "zip"].some((box) => box in problems);
  const atDetails = Boolean(details.name || details.email);
  const reached = placed ? PLACED : detailsDone ? 3 : details.day || atDetails ? 2 : methodPicked ? 1 : 0;

  return (
    <Page>
      <DoughBand reached={reached} />
      {placedWords || (
        <div className="px-4 pt-4 pb-12">
          <div className="container mx-auto max-w-5xl">
            <div className="mb-8">
              <p className="mb-2">
                <TextLink look="quiet" href="/order">
                  ← Back to the menu
                </TextLink>
              </p>
              <Title as="h1" look="message">
                Checkout
              </Title>
            </div>

            <Form form={form} starred pays className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
              <fieldset disabled={Boolean(unanswered)} className="min-w-0 space-y-8">
                <CheckoutCard id="method-heading" title="How would you like to get it?">
                  <Choices
                    labelledBy="method-heading"
                    chosen={method}
                    onChoose={(method) => {
                      setMethodPicked(true);
                      change({ method });
                    }}
                    options={FULFILLMENT_METHODS.map((m) => ({ value: m, label: FULFILLMENT_LABELS[m], under: feeWords(m === "delivery" ? computeOrder(shop, enriched, m, payment, null).deliveryFeeCents : 0) }))}
                  />

                  {isDelivery ? (
                    <>
                      <FreeDelivery config={config} subtotalCents={totals.subtotalCents} />
                      <div className="space-y-3">
                        <TextBox label="Street address" name="line1" required autoComplete="address-line1" value={details.line1} onChange={(line1) => change({ line1 })} />
                        <TextBox label="Apt / unit" name="line2" optional autoComplete="address-line2" value={details.line2} onChange={(line2) => change({ line2 })} />
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          <div className="col-span-2 sm:col-span-1">
                            <ChoiceBox
                              label="Town"
                              name="city"
                              required
                              autoComplete="address-level2"
                              options={delivery.cities.map((c) => ({ value: c, label: c }))}
                              value={details.city}
                              onChange={(city) => change({ city, zip: delivery.zips[delivery.cities.indexOf(city)] ?? details.zip })}
                            />
                          </div>
                          <TextBox label="State" name="state" required readOnly value={delivery.state} onChange={() => {}} />
                          <ChoiceBox label="ZIP" name="zip" required autoComplete="postal-code" options={delivery.zips.map((z) => ({ value: z, label: z }))} value={details.zip} onChange={(zip) => change({ zip })} />
                        </div>
                        <p className="text-xs text-muted">
                          We deliver to {joinList(delivery.cities)} (ZIPs {delivery.zips.join(", ")}).
                        </p>
                      </div>
                    </>
                  ) : (
                    <Note>
                      <div className="text-sm">
                        <p className="font-semibold">
                          Pickup in {config.pickup.city}, {config.pickup.state}
                        </p>
                        <p className="text-muted">We&apos;ll email you the exact pickup address with your order confirmation.</p>
                      </div>
                    </Note>
                  )}
                </CheckoutCard>

                <WhenCard method={method} booking={booking} />

                <CheckoutCard id="details-heading" title="Your details">
                  <div className="space-y-3">
                    <TextBox label="Name" name="name" required autoComplete="name" value={details.name} onChange={(name) => change({ name })} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextBox label="Email" name="email" kind="email" required value={details.email} onChange={(email) => change({ email })} />
                      <TextBox label="Phone" name="phone" kind="phone" optional value={details.phone} onChange={(phone) => change({ phone })} />
                    </div>
                    <LongBox label="Order notes" name="note" optional rows={3} value={details.note} onChange={(note) => change({ note })} />
                  </div>
                </CheckoutCard>
              </fieldset>

              <div className="min-w-0 space-y-6">
                <fieldset disabled={Boolean(unanswered)} className="min-w-0">
                  <CheckoutCard
                    id="summary-heading"
                    title="Order summary"
                    under={
                      booking.day && (
                        <span className="flex items-center gap-2">
                          <span className="text-sage-ink">
                            <Icon name="calendar" size={16} line={1.75} />
                          </span>
                          {SHORT_LABELS[method]} · {dayLabel(booking.day)}
                        </span>
                      )
                    }
                  >
                    <ul className="space-y-2 text-sm">
                      {enriched.map((item) => (
                        <li key={lineKey(item)}>
                          <p className="flex justify-between gap-3">
                            <span>
                              {item.qty} × {item.name}
                            </span>
                            {formatCents(item.lineTotalCents)}
                          </p>
                          {item.product.canSlice && (
                            <div className="mt-1.5 mb-1">
                              <SliceSwitch item={item} />
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                    <div className="border-t border-border pt-4">
                      <TextBox label="Have a coupon code?" name="coupon" kind="code" placeholder="Enter code" value={details.coupon} onChange={(code) => change({ coupon: code.toUpperCase() })} good={coupon ? `Code ${coupon.code} applied 🎉` : undefined} />
                    </div>
                    <dl className="space-y-1.5 border-t border-border pt-4 text-sm">
                      <Row label="Subtotal" value={formatCents(totals.subtotalCents)} />
                      {totals.discountCents > 0 && <Row label={`Coupon (${totals.couponCode})`} value={`-${formatCents(totals.discountCents)}`} />}
                      {isDelivery && <Row label="Delivery fee" value={feeWords(totals.deliveryFeeCents, "")} />}
                      {isCard && <Row label={`Card fee (${formatPercent(config.cardSurchargeBps)})`} value={formatCents(totals.cardSurchargeCents)} />}
                    </dl>
                    <p className="flex items-center justify-between border-t border-border pt-3 text-lg font-semibold">
                      Total <span className="text-2xl text-sage-deep">{formatCents(totals.totalCents)}</span>
                    </p>
                  </CheckoutCard>
                </fieldset>

                <CheckoutCard id="payment-heading" title="Payment">
                  <fieldset disabled={Boolean(unanswered)} className="flex min-w-0 flex-col gap-4">
                    <Choices
                      labelledBy="payment-heading"
                      chosen={payment}
                      onChoose={(payment) => change({ payment })}
                      options={ways.map((m) => (m === "card" ? { value: m, label: "Pay by card", under: `+${formatPercent(config.cardSurchargeBps)} card fee` } : { value: m, label: CASH, under: "No card fee" }))}
                    />
                    {/* Only hidden, so a card that's typed is still there after a look at cash. */}
                    {ways.includes("card") && (
                      <div hidden={!isCard || Boolean(unanswered && !form.sending)}>
                        <div id="square-card" className="min-h-13" />
                        <div role="status">
                          {card.loadError ? <p className="problem mt-2">{card.loadError}</p> : !card.ready && <p className="mt-2 text-xs text-muted">Loading secure card field…</p>}
                        </div>
                        {card.loadError && <RefreshButton />}
                      </div>
                    )}
                  </fieldset>
                  <div className="pt-1">
                    <FormFoot form={form} sending="Placing order…" note={unanswered && !form.sending ? "Your order was sent, but no answer came back. Press the button to see if it went through." : isCard ? "Card is charged securely by Square." : "Pay with cash when you pick up or receive your order."}>
                      {unanswered && !form.sending ? "Check my order" : isCard ? `Pay ${formatCents(totals.totalCents)} & place order` : "Place order"}
                    </FormFoot>
                  </div>
                </CheckoutCard>
              </div>
            </Form>
          </div>
        </div>
      )}
    </Page>
  );
}

/** A little wider than its button's room, so the last part stays whole on a phone; only the narrowest breaks it, at the "/". */
const CASH = (
  <span className="-mx-2 block">
    Cash at <span className="inline-block">{HANDOVER.replace("/", "/\u200B")}</span>
  </span>
);

const feeWords = (cents: number, fee = " fee") => (cents === 0 ? "Free" : `${formatCents(cents)}${fee}`);

function Plain({ children, ...head }: { children: ReactNode } & Omit<Parameters<typeof PageHead>[0], "children">) {
  return (
    <Page>
      <PageHead look="message" {...head}>{children}</PageHead>
    </Page>
  );
}

const BackToMenu = () => <Button href="/order">Back to the menu</Button>;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
