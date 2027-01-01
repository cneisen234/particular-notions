import type { ReactNode, Ref } from "react";
import { Section } from "./Page";
import Title from "./Title";

const LOOKS = {
  page: { ground: "page-top dust-surface", room: "top", title: "page", line: "mt-5", under: "" },
  shop: { ground: "page-top dust-cream", room: "top", title: "page", line: "mt-4", under: "" },
  message: { ground: "", room: "wide", title: "message", line: "mt-4", under: "text-muted" },
} as const;

/** A page's title, on Megan's green table that breaks up into the section under it. `look`: for the shop, or for a page with only a message, which has no table. `eyebrow`: the small label over it. `children`: what stands under it. */
export default function PageHead({ title, look = "page", eyebrow, titleRef, children }: { title: string; look?: keyof typeof LOOKS; eyebrow?: string; titleRef?: Ref<HTMLHeadingElement>; children?: ReactNode }) {
  const { ground, room, title: titleLook, line, under } = LOOKS[look];
  return (
    <div className={ground}>
      <Section room={room} width="4xl">
        <div className="middle">
          {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
          <Title as="h1" look={titleLook} ref={titleRef} tabIndex={titleRef ? -1 : undefined}>
            {title}
          </Title>
          <div className={`divider-sparkle ${line}`} />
          {children && <div className={`mt-6 flex max-w-2xl flex-col items-center text-lg ${under}`}>{children}</div>}
        </div>
      </Section>
    </div>
  );
}
