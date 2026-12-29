import { type PackOption, packOptions, type Product } from "@/lib/inventory";
import { useCart } from "./CartProvider";

/** Why another one can't be added, once it can't. */
export default function WhyFull({ product, option }: { product: Product; option: PackOption }) {
  const { isFull } = useCart();
  if (!isFull(product.id, option)) return null;
  const [regular] = packOptions(product);
  return <p className="mt-2 text-xs text-gold-ink">{isFull(product.id, regular) ? "That’s the most we can bake for one day" : `Not enough left on any one day for a ${option.label}`}</p>;
}
