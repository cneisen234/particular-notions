import type { Metadata } from "next";
import Image from 'next/image';
import Zoom from '@/components/Zoom';
import { Button } from '@/components/Button';
import { Page, Section } from '@/components/Page';
import PageHead from '@/components/PageHead';
import PhotoFrame from '@/components/PhotoFrame';

export const metadata: Metadata = {
  title: "Meet Megan",
  description: "Meet Megan, the baker behind Megan’s Sourdough: naturally leavened loaves and bakes, made by hand in small batches.",
};

export default function About() {
  return (
    <Page>
      <PageHead title="Meet Megan" />

      <Section ground="white" width="5xl">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="order-2 md:order-1">
            <div className="space-y-4 text-lg leading-relaxed text-muted">
              <p>Hi, I&apos;m Megan!</p>
              <p>
                I love serving my community in simple ways, and baking is one of
                my favorites. Sharing a fresh loaf with a neighbor is about as
                simple and as good as it gets.
              </p>
              <p>
                I bake sourdough at home: sandwich loaves, scones and cookies,
                all made by hand in small batches.
              </p>
              <p>
                Everything is baked to order, so it&apos;s fresh when you pick it
                up or I drop it off.
              </p>
            </div>
          </div>
          <div className="order-1 md:order-2 flex justify-center">
            <PhotoFrame>
              <Zoom src="/megan.webp" alt="Megan, the baker behind Megan’s Sourdough">
                <Image
                  src="/megan.webp"
                  alt="Megan, the baker behind Megan’s Sourdough"
                  width={460}
                  height={615}
                  className="w-full h-auto object-cover"
                />
              </Zoom>
            </PhotoFrame>
          </div>
        </div>
      </Section>

      <Section ground="pattern" width="2xl">
        <div className="flex flex-col justify-center gap-4 sm:flex-row">
          <Button href="/order">Order Online</Button>
          <Button look="gold" href="/contact">Contact Megan</Button>
        </div>
      </Section>
    </Page>
  );
}
