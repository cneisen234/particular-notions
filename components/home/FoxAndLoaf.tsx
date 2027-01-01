import Image from "next/image";
import { FOX } from "../Fox";

/** Where the logo's drawing sits: the same box for what's behind the loaf and what's in front. */
const BOX = "60 50 690 530";

/** The logo with the real thing in it: the gold oval, Megan's own loaf on her table, and the fox with its tail around it. */
export default function FoxAndLoaf() {
  return (
    <div className="relative aspect-[690/530] w-full">
      <svg viewBox={BOX} className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="ring" x1="0" x2="1" y2=".5">
            <stop stopColor="var(--gold-light)" />
            <stop offset=".6" stopColor="var(--gold)" />
            <stop offset="1" stopColor="var(--gold-deep)" />
          </linearGradient>
        </defs>
        <ellipse cx="402" cy="288" rx="318" ry="190" fill="var(--white)" stroke="url(#ring)" strokeWidth="13" />
      </svg>
      <Image src="/loaf-in-oval.webp" alt="Megan’s sourdough sandwich bread, sliced, on her green table" fill sizes="(min-width: 1024px) 42rem, 100vw" loading="eager" fetchPriority="high" />
      <svg viewBox={BOX} className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
        <path d="M454 203C470 226 498 231 520 229C543 246 531 290 527 330C524 380 543 400 546 441L600 446L640 300L580 190Z" fill="var(--white)" />
        <path className="fox-edge" fillRule="evenodd" d={FOX} />
        <path className="fill-fox" fillRule="evenodd" d={FOX} />
      </svg>
    </div>
  );
}
