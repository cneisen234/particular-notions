import type { ComponentProps } from "react";

const LOOKS = { white: "card", cream: "card-cream", bakery: "card-bakery" };
const KINDS = { normal: "", big: " card-big", raised: " card-big card-raised", flat: " card-flat" };

/** Something in its own frame. `className`: only how what's in it is arranged, and its room. */
export function Card({ as: Tag = "div", look = "white", kind = "normal", className = "", ...rest }: { as?: "div" | "section"; look?: keyof typeof LOOKS; kind?: keyof typeof KINDS } & ComponentProps<"div">) {
  return <Tag {...rest} className={`${LOOKS[look]}${KINDS[kind]} ${className}`} />;
}

/** Something to know, inside a card. */
export function Note({ big = false, ...rest }: { big?: boolean } & Omit<ComponentProps<"div">, "className">) {
  return <div {...rest} className={big ? "note note-big" : "note"} />;
}
