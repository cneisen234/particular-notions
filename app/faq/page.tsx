import type { Metadata } from "next";
import { Button } from '@/components/Button';
import FaqList, { type Faq } from '@/components/FaqList';
import { Page, Section } from '@/components/Page';
import PageHead from '@/components/PageHead';
import Title from '@/components/Title';
import { joinList } from '@/lib/details';
import { CASH_WORDS } from '@/lib/fulfillment';
import { formatShort } from '@/lib/money';
import { getShopConfig } from '@/lib/shop';
import type { ShopConfig } from '@/lib/shop-config';

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers about ordering, pickup and delivery from Megan’s Sourdough.",
};

// The wording lives here; the facts in it (pickup town, delivery towns, the
// free-delivery amount) come from the shop's settings, so they never drift.
function faqs(config: ShopConfig): Faq[] {
  return [
    {
      question: 'Is everything made by hand?',
      answer:
        'Yes — every single bake. I mix, fold, shape and bake each order by hand in small batches. Nothing is mass-produced.',
    },
    {
      // Megan's own words, from her email of January 1, 2027.
      question: 'What ingredients do you use in your products?',
      answer:
        'All-purpose wheat flour, locally made natural honey, and salt for the bread, plus whatever added ingredients are in the specialty loaves.\n\nAllergen disclaimer: May contain wheat, milk, egg products.',
    },
    {
      question: 'How do I order?',
      answer:
        `Head to the Order page, add what you’d like, and check out. You pick your day at checkout — order before the daily cutoff and it can be ready as soon as the next day, or book up to three months ahead. Pickup is in ${config.pickup.city}, or local delivery to ${joinList(config.delivery.cities)}${config.freeDeliveryThresholdCents > 0 ? ` (free on orders ${formatShort(config.freeDeliveryThresholdCents)} and up)` : ''}. ${payWords(config)}`,
    },
    {
      question: 'Why do loaves take an extra day?',
      answer:
        'Sourdough can’t be rushed. Each loaf needs time to rise and develop flavor before it’s baked, so loaves need a day more notice than the other bakes — checkout only offers days they can be ready.',
    },
    {
      question: 'How should I store my bread?',
      answer:
        'Keep it at room temperature in a bread bag or wrapped in a towel for a few days. For longer, slice it and freeze it — toast slices straight from the freezer.',
    },
  ];
}

function payWords(config: ShopConfig): string {
  if (config.payments.card && config.payments.cash) return `Pay securely by card, or choose ${CASH_WORDS}.`;
  if (config.payments.card) return 'Pay securely by card.';
  return `Pay with ${CASH_WORDS}.`;
}

// The facts come from the database on every visit.
export const dynamic = 'force-dynamic';

export default async function FAQ() {
  const config = await getShopConfig();

  return (
    <Page>
      <PageHead title="Frequently Asked Questions" />

      <Section ground="white" width="3xl">
        <FaqList faqs={faqs(config)} />
      </Section>

      <Section width="2xl">
        <div className="middle">
          <Title as="h2" look="band">Still curious?</Title>
          <p className="text-lg mb-8 text-muted">
            If your question isn&apos;t here, just ask — I am always happy to help.
          </p>
          <Button href="/contact">Contact Me</Button>
        </div>
      </Section>
    </Page>
  );
}
