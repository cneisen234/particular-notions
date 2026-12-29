import Image from "next/image";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Page, Section } from "@/components/Page";
import Title from "@/components/Title";
import { payWays } from "@/lib/fulfillment";
import { SITE_NAME } from "@/lib/megans-sourdough";
import { getShopConfig } from "@/lib/shop";

// The pickup town comes from the shop's settings on every visit.
export const dynamic = "force-dynamic";

export default async function Home() {
  const config = await getShopConfig();
  return (
    <Page>
      <Section room="hero" width="4xl">
        <div className="text-center">
          <div className="fade-in mb-8 flex justify-center">
            <Card kind="raised" className="px-8 py-6">
              <Image src="/logo-megans-sourdough.jpg" alt={SITE_NAME} width={440} height={340} className="h-auto w-full max-w-sm" loading="eager" />
            </Card>
          </div>
          <div className="fade-in stagger-1">
            <Title as="h1" look="tagline">
              Fresh sourdough, baked to order.
            </Title>
          </div>
          <p className="fade-in stagger-2 mx-auto max-w-2xl text-lg text-muted">
            Naturally leavened loaves and sourdough bakes,
            <br className="hidden md:inline" /> made by hand in small batches and baked fresh for your table.
          </p>
        </div>
      </Section>

      <Section ground="white" room="close" width="4xl">
        <Card look="bakery" kind="big" className="flex flex-col items-center p-10 text-center md:p-14">
          <span className="eyebrow mb-3">Fresh from the kitchen</span>
          <Title as="h2" look="band">
            Now taking orders
          </Title>
          <div className="divider-sparkle mb-6" />
          <p className="mb-8 max-w-2xl text-lg leading-relaxed text-muted">
            Sandwich loaves, scones, cookies and more, made fresh to order. Order today for next-day pickup in {config.pickup.city} or local delivery — pay by {payWays(config)}.
          </p>
          <Button href="/order">Order Online</Button>
        </Card>
      </Section>
    </Page>
  );
}
