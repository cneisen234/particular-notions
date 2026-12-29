import type { ComponentProps } from "react";

const LOOKS = {
  page: "text-5xl text-sage-ink",
  message: "text-4xl text-sage-ink",
  band: "mb-5 text-4xl text-sage-ink",
  tagline: "mb-3 font-brand text-xl font-medium tracking-normal text-sage-text md:text-2xl",
  lost: "text-3xl md:text-4xl",
  group: "mb-1 text-3xl",
  card: "mb-2 text-3xl",
  underIcon: "mb-3 text-3xl",
  part: "text-2xl",
  product: "mb-1 text-xl",
  month: "text-xl",
  column: "mb-4 font-brand text-base font-semibold",
  question: "font-brand text-lg font-semibold tracking-normal",
};

/** Every title on the site. `look`: its size and the room under it. With a `tabIndex` the cursor can be put on it. */
export default function Title({ as: Tag, look, ...rest }: { as: "h1" | "h2" | "h3"; look: keyof typeof LOOKS } & Omit<ComponentProps<"h1">, "className">) {
  return <Tag {...rest} className={`${LOOKS[look]}${rest.tabIndex === undefined ? "" : " outline-none"}`} />;
}
