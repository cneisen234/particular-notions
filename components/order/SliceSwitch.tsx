"use client";

import { formatCents } from "@/lib/money";
import { packName } from "@/lib/inventory";
import Switch from "../Switch";
import { type EnrichedItem, useCart } from "./CartProvider";

/** Pre-slice a cart line, with what it costs a loaf. */
export default function SliceSwitch({ item }: { item: EnrichedItem }) {
  const { shop, setSliced } = useCart();
  return (
    <Switch on={item.sliced} onChange={(on) => setSliced(item, on)} label={`Pre-slice ${packName(item.product, item.pack)}`}>
      Pre-slice <span className="text-muted">(+{formatCents(shop.config.slicingFeeCents)} a loaf)</span>
    </Switch>
  );
}
