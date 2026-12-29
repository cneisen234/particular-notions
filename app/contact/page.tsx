import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import ContactForm from "@/components/ContactForm";
import EmailAddress from "@/components/EmailAddress";
import { Page, Section } from "@/components/Page";
import PageHead from "@/components/PageHead";
import RoundIcon from "@/components/RoundIcon";
import Title from "@/components/Title";
import { joinList } from "@/lib/details";
import { getShopConfig } from "@/lib/shop";

export const metadata: Metadata = {
  title: "Get in Touch",
  description: "Questions about an order, pickup, or delivery? Send Megan’s Sourdough a message.",
};

// The pickup and delivery towns come from the shop's settings on every visit.
export const dynamic = "force-dynamic";

export default async function Contact() {
  const { pickup, delivery } = await getShopConfig();
  return (
    <Page>
      <PageHead title="Get in Touch">
        <p>Questions about an order, pickup, or delivery — I read every message.</p>
      </PageHead>

      <Section ground="white" width="4xl">
        <div className="space-y-16 md:space-y-24">
          <Card className="p-8 md:p-10">
            <Title as="h2" look="card">
              Send a message
            </Title>
            <p className="mb-8 text-lg leading-relaxed text-muted">Ask about an order, pickup, or delivery, and I&apos;ll get back to you.</p>
            <ContactForm />
          </Card>
          <div className="grid gap-8 md:grid-cols-2">
            <WayToReach title="Email" icon={<RoundIcon name="mail" />} action={<EmailAddress variant="button" />}>
              The best way to reach me with questions about your order. Click below to copy the address.
            </WayToReach>
            <WayToReach
              title="Pickup & Delivery"
              icon={<RoundIcon gold name="box" />}
              action={<Button href="/order">Order Online</Button>}
            >
              Every order is baked fresh, then ready for pickup in {pickup.city} or local delivery to {joinList(delivery.cities)}. Order online and choose what works for you.
            </WayToReach>
          </div>
        </div>
      </Section>

      <Section ground="pattern" width="4xl">
        <div className="mx-auto flex w-fit flex-col gap-4 sm:flex-row">
          <Button href="/faq">Read the FAQ</Button>
          <Button look="gold" href="/about">Meet Megan</Button>
        </div>
      </Section>
    </Page>
  );
}

function WayToReach({ title, icon, action, children }: { title: string; icon: ReactNode; action: ReactNode; children: ReactNode }) {
  return (
    <Card className="flex flex-col p-8">
      <div className="mb-5">{icon}</div>
      <Title as="h2" look="underIcon">
        {title}
      </Title>
      <p className="mb-6 text-lg leading-relaxed text-muted">{children}</p>
      <div className="mt-auto">{action}</div>
    </Card>
  );
}
