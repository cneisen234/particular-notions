import Icon, { type IconName } from "./Icon";

/** An icon on a sage circle. `gold`: on the logo's gold instead. `big`: for one that stands alone. */
export default function RoundIcon({ name, gold = false, big = false }: { name: IconName; gold?: boolean; big?: boolean }) {
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full text-surface ${big ? "size-16" : "size-14"} ${gold ? "bg-gold" : "bg-sage-deep"}`}>
      <Icon name={name} size={28} line={big ? 2.5 : 2} />
    </div>
  );
}
