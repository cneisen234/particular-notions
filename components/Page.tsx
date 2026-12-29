import type { ReactNode } from "react";

const PAGES = { sections: "min-h-screen", form: "min-h-screen px-4 py-12", centered: "flex flex-1 items-center justify-center px-4 py-20" };

/** What's between the header and the footer, where "Skip to content" lands. */
export function Page({ look = "sections", children }: { look?: keyof typeof PAGES; children: ReactNode }) {
  return (
    <main id="main-content" tabIndex={-1} className={PAGES[look]}>
      {children}
    </main>
  );
}

const GROUNDS = { none: "", white: "bg-surface", pattern: "bakery-bg" };
const ROOMS = { wide: "section-padding", hero: "px-4 py-20", close: "px-4 py-16", closer: "px-4 py-14", last: "px-4 pb-42" };
const WIDTHS = { "2xl": "max-w-2xl", "3xl": "max-w-3xl", "4xl": "max-w-4xl", "5xl": "max-w-5xl", "6xl": "max-w-6xl" };

/** One band across the page. `ground`: what it's on. `room`: the space above and below. `width`: how wide what's in it gets. */
export function Section({ ground = "none", room = "wide", width, children }: { ground?: keyof typeof GROUNDS; room?: keyof typeof ROOMS; width: keyof typeof WIDTHS; children: ReactNode }) {
  return (
    <section className={`${ROOMS[room]} ${GROUNDS[ground]}`}>
      <div className={`container mx-auto ${WIDTHS[width]}`}>{children}</div>
    </section>
  );
}
