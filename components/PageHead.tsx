import type { ReactNode, Ref } from "react";
import { Section } from "./Page";
import Title from "./Title";

const LOOKS = {
  page: { room: "close", title: "page", line: "mt-5" },
  shop: { room: "closer", title: "page", line: "mt-4" },
  message: { room: "wide", title: "message", line: "mt-4" },
} as const;

/** A page's title. `look`: for the shop, or for a page with only a message. `eyebrow`: the small label over it. `children`: what stands under it. */
export default function PageHead({ title, look = "page", eyebrow, titleRef, children }: { title: string; look?: keyof typeof LOOKS; eyebrow?: string; titleRef?: Ref<HTMLHeadingElement>; children?: ReactNode }) {
  const { room, title: titleLook, line } = LOOKS[look];
  return (
    <Section room={room} width="4xl">
      <div className="flex flex-col items-center text-center">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <Title as="h1" look={titleLook} ref={titleRef} tabIndex={titleRef ? -1 : undefined}>
          {title}
        </Title>
        <div className={`divider-sparkle ${line}`} />
        {children && <div className="mt-6 flex max-w-2xl flex-col items-center text-lg text-muted">{children}</div>}
      </div>
    </Section>
  );
}
