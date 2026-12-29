import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Page } from "@/components/Page";
import Sparkle from "@/components/Sparkle";
import Title from "@/components/Title";

export default function NotFound() {
  return (
    <Page look="centered">
      <Card className="relative w-full max-w-lg px-8 py-12 text-center md:px-12 md:py-16">
        <Sparkle at="-top-2 left-6" size={16} />
        <Sparkle at="top-8 -right-2" size={12} />
        <Sparkle at="-bottom-2 right-10" size={14} />

        <p className="eyebrow mb-4">Page not found</p>

        <div className="mb-4 flex items-center justify-center gap-2 sm:gap-3">
          <Four />
          <Loaf />
          <Four />
        </div>
        <span className="sr-only">404 — page not found</span>

        <Title as="h1" look="lost">
          This page didn&rsquo;t{" "}
          <span className="italic text-gold-ink">
            rise
          </span>
          .
        </Title>
        <div className="divider-sparkle mx-auto my-5" />
        <p className="text-lg text-muted">
          We couldn&rsquo;t find the page you were looking for — but there&rsquo;s
          plenty more fresh from the oven.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
          <Button href="/">Take me home</Button>
          <Button look="gold" href="/order">Order Online</Button>
        </div>
      </Card>
    </Page>
  );
}

function Four() {
  return (
    <span
      aria-hidden
      className="font-serif text-[clamp(76px,22vw,132px)] font-semibold leading-none text-sage-deep"
    >
      4
    </span>
  );
}

/** The "0" of 404: a scored sourdough loaf. */
function Loaf() {
  return (
    <svg
      viewBox="6 12 84 72"
      aria-hidden
      className="mt-[0.18em] h-auto w-[clamp(70px,20vw,120px)] shrink-0"
    >
      <path
        d="M9 62 C9 32, 28 14, 48 14 C68 14, 87 32, 87 62 C87 76, 72 82, 48 82 C24 82, 9 76, 9 62 Z"
        fill="var(--gold)"
        stroke="var(--gold-deep)"
        strokeWidth="3"
      />
      {[0, 15, 30].map((dx) => (
        <g key={dx} transform={`translate(${dx} 0)`}>
          <path d="M23 62 Q 28 44, 39 31" fill="none" stroke="var(--gold-deep)" strokeWidth="6" strokeLinecap="round" />
          <path d="M25 61 Q 30 44, 40 32" fill="none" stroke="var(--gold-soft)" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
      <circle cx="33" cy="24" r="1.5" fill="var(--white)" />
      <circle cx="58" cy="21" r="1.5" fill="var(--white)" />
      <circle cx="74" cy="34" r="1.5" fill="var(--white)" />
      <circle cx="18" cy="46" r="1.5" fill="var(--white)" />
    </svg>
  );
}
