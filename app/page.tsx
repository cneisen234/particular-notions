import { Button } from "@/components/Button";
import FoxAndLoaf from "@/components/home/FoxAndLoaf";
import Rack from "@/components/home/Rack";
import { Page, Section } from "@/components/Page";
import Title from "@/components/Title";
import { rackStock } from "@/lib/rack";
import { getShop } from "@/lib/shop";

// How many of each loaf can still be baked comes from the shop's database on every visit.
export const dynamic = "force-dynamic";

export default async function Home() {
  const now = new Date();
  const shop = await getShop(now);
  const stock = rackStock(shop, now);
  return (
    <Page>
      <Section room="hero" width="6xl">
        <div className="grid items-center gap-10 lg:grid-cols-[5fr_7fr]">
          <div>
            <Title as="h1" look="hero">
              Fresh sourdough, baked to order.
            </Title>
            <p className="mt-5 mb-8 max-w-lg text-lg text-muted">Naturally leavened loaves and sourdough bakes, made by hand in small batches and baked fresh for your table.</p>
            <div className="flex flex-wrap gap-4">
              <Button href="/order">Order Online</Button>
              <Button look="gold" href="/about">
                Meet Megan
              </Button>
            </div>
          </div>
          <FoxAndLoaf />
        </div>
      </Section>

      {stock && <Rack stock={stock} />}
    </Page>
  );
}
