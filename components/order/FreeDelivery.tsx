import { formatCents } from "@/lib/money";
import type { ShopConfig } from "@/lib/shop-config";

/** How far the order is from free delivery: the same words in the cart and at checkout. */
export default function FreeDelivery({ config, subtotalCents }: { config: ShopConfig; subtotalCents: number }) {
  const from = config.freeDeliveryThresholdCents;
  if (from <= 0) return null;
  return (
    <p className="text-sm font-semibold text-sage-text">
      {subtotalCents >= from ? "🎉 You've qualified for free delivery!" : `Add ${formatCents(from - subtotalCents)} more for free delivery (orders ${formatCents(from)}+).`}
    </p>
  );
}
