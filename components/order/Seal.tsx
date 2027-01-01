import { useId } from "react";
import { FOX } from "../Fox";

/** The round sticker that closes a bag. */
export default function Seal() {
  const arc = useId();
  return (
    <svg viewBox="0 0 100 100" className="bag-seal" aria-hidden="true">
      <circle cx="50" cy="50" r="49" fill="var(--cream)" />
      <circle cx="50" cy="50" r="45" fill="none" stroke="var(--gold)" strokeWidth="2.4" />
      <path id={arc} d="M14 50a36 36 0 0 1 72 0" fill="none" />
      <text className="seal-word">
        <textPath href={`#${arc}`} startOffset="50%" textAnchor="middle">
          HANDMADE
        </textPath>
      </text>
      <path className="fill-sage-deep" fillRule="evenodd" d={FOX} transform="translate(13.5 28) scale(.088)" />
    </svg>
  );
}
