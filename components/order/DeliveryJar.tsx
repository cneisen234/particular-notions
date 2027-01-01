import Image from "next/image";
import { formatCents } from "@/lib/money";
import type { ShopConfig } from "@/lib/shop-config";
import { useSteps } from "../use-steps";
import { useCart } from "./CartProvider";

const LEVELS = 10;
const LEVEL_MS = 90;

/** Sourdough starter that rises with the order, to a band that's free delivery. */
export default function DeliveryJar({ config }: { config: ShopConfig }) {
  const { subtotalCents } = useCart();
  const from = config.freeDeliveryThresholdCents;
  const reached = subtotalCents >= from;
  const level = useSteps(reached ? LEVELS - 1 : Math.floor((subtotalCents / Math.max(1, from)) * (LEVELS - 1)), LEVEL_MS);
  if (from <= 0) return null;
  return (
    <div className="jar">
      {Array.from({ length: LEVELS }, (_, i) => (
        <Image key={i} src={`/jar/${i}.webp`} alt="" width={400} height={424} sizes="(min-width: 1024px) 15rem, 36vw" className={i === level ? "jar-level" : "jar-level invisible"} />
      ))}
      <p className={`jar-flag ${reached ? "jar-flag-reached" : ""}`}>
        <strong className="block">Free delivery{reached && " ✓"}</strong>
        {reached ? "You’ve got it" : `${formatCents(from - subtotalCents)} to go`}
      </p>
    </div>
  );
}
