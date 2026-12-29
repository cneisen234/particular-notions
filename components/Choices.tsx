import type { ReactNode } from "react";

type Props<Value extends string> = {
  /** The id of the title that asks. */
  labelledBy: string;
  chosen: Value;
  onChoose: (value: Value) => void;
  options: { value: Value; label: ReactNode; under: string }[];
};

/** One of two ways, as big buttons with what each costs under it. */
export default function Choices<Value extends string>({ labelledBy, chosen, onChoose, options }: Props<Value>) {
  return (
    <div className="grid grid-cols-2 gap-3" role="group" aria-labelledby={labelledBy}>
      {options.map((o) => (
        <button type="button" key={o.value} onClick={() => onChoose(o.value)} aria-pressed={chosen === o.value} className="choice">
          {o.label}
          <span className="mt-0.5 block text-xs font-normal text-muted">{o.under}</span>
        </button>
      ))}
    </div>
  );
}
