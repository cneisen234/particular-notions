import Link from "next/link";
import type { ComponentProps } from "react";

const LOOKS = { sage: "btn-primary", gold: "btn-gold", cream: "btn-cream" };
const KINDS = { normal: "", small: " btn-small", floating: " btn-floating", long: " btn-long" };

type Pressed = Omit<ComponentProps<"button">, "className">;
type Goes = Omit<ComponentProps<typeof Link>, "className">;

/** Every button on the site. With an `href` it goes to a page. `wide`: as wide as what it stands in. */
export function Button({ look = "sage", kind = "normal", wide = false, ...rest }: { look?: keyof typeof LOOKS; kind?: keyof typeof KINDS; wide?: boolean } & (Pressed | Goes)) {
  const className = `${LOOKS[look]}${KINDS[kind]}${wide ? " w-full" : ""}`;
  return "href" in rest ? <Link {...rest} className={className} /> : <button type="button" {...rest} className={className} />;
}

const SIZES = { 28: "size-7", 32: "size-8", 36: "size-9", 40: "size-10", 44: "size-11" };
const ROUND_LOOKS = { plain: "icon-btn-plain", wash: "icon-btn-wash", sage: "icon-btn-sage", glass: "icon-btn-glass", sign: "icon-btn-sign" };

/** A round one with only a sign in it. `label`: what it does, for screen readers. */
export function RoundButton({ label, size, look, ...rest }: { label: string; size: keyof typeof SIZES; look: keyof typeof ROUND_LOOKS } & Omit<Pressed, "aria-label">) {
  return <button type="button" {...rest} aria-label={label} className={`icon-btn ${ROUND_LOOKS[look]} ${SIZES[size]}`} />;
}

const TEXT_LOOKS = { sage: "text-btn-sage", quiet: "text-btn-quiet", plain: "text-btn-plain" };

/** One that reads as words in a line. */
export function TextButton({ look, ...rest }: { look: keyof typeof TEXT_LOOKS } & Pressed) {
  return <button type="button" {...rest} className={`text-btn tap ${TEXT_LOOKS[look]}`} />;
}

const LINK_LOOKS = { underlined: "tap underline", quiet: "tap text-sm text-muted underline", plain: "tap hover:underline", sage: "tap text-sage-text hover:underline" };

/** A link in or under a text. One to another website opens beside this one. */
export function TextLink({ look, ...rest }: { look: keyof typeof LINK_LOOKS; href: string } & Omit<Goes, "href">) {
  return <Link {...rest} {...(rest.href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })} className={LINK_LOOKS[look]} />;
}
