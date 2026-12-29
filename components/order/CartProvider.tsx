"use client";

// The cart: which products, in which pack, pre-sliced or not, and how many. It's kept on this device, and brought back in
// line with the shop each time a page loads (something sold out, a lower limit). A product can have a line for each pack,
// and one more for each pre-sliced; they share its daily limit.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  asPackSize,
  cartUnits,
  getProduct,
  isOrderable,
  packName,
  packOption,
  type PackOption,
  type PackSize,
  type Product,
  type Shop,
} from "@/lib/inventory";
import { slicingCentsFor } from "@/lib/pricing";

const STORAGE_KEY = "pn-cart-v1";

/** What makes a line its own. `pack`: null for the regular one. */
type Line = { productId: string; pack: PackSize | null; sliced: boolean };
type CartItem = Line & { qty: number };

export type EnrichedItem = CartItem & {
  product: Product;
  option: PackOption;
  /** The product's name with its pack, e.g. "Sugar Sourdough Cookies (12-Pack)", and ", pre-sliced" when it is. */
  name: string;
  /** What slicing adds to the line (in lineTotalCents). */
  slicingCents: number;
  lineTotalCents: number;
};

type CartContextValue = {
  /** The shop as this page loaded it: settings, catalog, what's left. */
  shop: Shop;
  /** Its lines with their products, prices and names. */
  enriched: EnrichedItem[];
  count: number;
  subtotalCents: number;
  /** As many as fit in its daily limit; none removes the line. */
  setQty: (line: Line, qty: number) => void;
  /** The line becomes the other kind, joining one that's there already. */
  setSliced: (line: Line, sliced: boolean) => void;
  clear: () => void;
  /** Another of it wouldn't fit in the most left on any one day. */
  isFull: (productId: string, option: PackOption) => boolean;
  /** What this device kept is in it. */
  hydrated: boolean;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export const lineKey = ({ productId, pack, sliced }: Line) => `${productId}|${pack ?? ""}|${sliced ? "sliced" : ""}`;
const sameLine = (a: Line, b: Line) => lineKey(a) === lineKey(b);
const canBeSliced = (shop: Shop, productId: string) => getProduct(shop, productId)?.canSlice === true;

/** `items` with this many of a line, in its place: as many as fit beside the product's other lines. */
function withQty(shop: Shop, items: CartItem[], line: Line, wanted: number): CartItem[] {
  const product = getProduct(shop, line.productId);
  const option = product && isOrderable(product) ? packOption(product, line.pack) : undefined;
  const others = items.filter((i) => !sameLine(i, line));
  const room = option ? Math.floor((product!.remaining - (cartUnits(shop, others).get(line.productId) ?? 0)) / option.limitUnits) : 0;
  const qty = Math.min(Math.floor(wanted), room);
  if (!(qty > 0)) return others;
  const { productId, pack, sliced } = line;
  const item = { productId, pack, sliced, qty };
  return others.length < items.length ? items.map((i) => (sameLine(i, line) ? item : i)) : [...items, item];
}

/** What this device kept, as the shop is now. */
function reconcile(shop: Shop, kept: unknown): CartItem[] {
  let items: CartItem[] = [];
  for (const it of Array.isArray(kept) ? (kept as Partial<CartItem>[]) : []) {
    if (typeof it?.productId !== "string" || typeof it.qty !== "number") continue;
    const line = { productId: it.productId, pack: asPackSize(it.pack), sliced: it.sliced === true && canBeSliced(shop, it.productId) };
    items = withQty(shop, items, line, (items.find((i) => sameLine(i, line))?.qty ?? 0) + it.qty);
  }
  return items;
}

export function CartProvider({ shop, children }: { shop: Shop; children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const kept = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the server can't know what this device kept
      if (kept) setItems(reconcile(shop, JSON.parse(kept)));
    } catch (err) {
      console.error("[cart] What this device kept couldn't be read, so the cart starts empty:", err);
    }
    setHydrated(true);
  }, [shop]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.error("[cart] This device wouldn't keep the cart:", err);
    }
  }, [items, hydrated]);

  const setQty = useCallback((line: Line, qty: number) => setItems((now) => withQty(shop, now, line, qty)), [shop]);
  const setSliced = useCallback(
    (line: Line, sliced: boolean) =>
      setItems((now) => {
        const from = now.find((i) => sameLine(i, line));
        if (!from || (sliced && !canBeSliced(shop, line.productId))) return now;
        const other = now.find((i) => sameLine(i, { ...line, sliced }));
        return now.filter((i) => i !== other).map((i) => (i === from ? { ...i, sliced, qty: i.qty + (other?.qty ?? 0) } : i));
      }),
    [shop],
  );
  const clear = useCallback(() => setItems([]), []);

  const enriched = useMemo<EnrichedItem[]>(() => {
    return items.flatMap((it) => {
      const product = getProduct(shop, it.productId);
      const option = product && packOption(product, it.pack);
      if (!product || !option) return [];
      const slicingCents = slicingCentsFor(shop.config, product, option, it.qty, it.sliced);
      return [{ ...it, product, option, name: packName(product, it.pack, it.sliced), slicingCents, lineTotalCents: option.priceCents * it.qty + slicingCents }];
    });
  }, [shop, items]);

  const value = useMemo<CartContextValue>(() => {
    const units = cartUnits(shop, enriched);
    return {
      shop,
      enriched,
      count: enriched.reduce((n, i) => n + i.qty, 0),
      subtotalCents: enriched.reduce((n, i) => n + i.lineTotalCents, 0),
      setQty,
      setSliced,
      clear,
      isFull: (productId, option) => (units.get(productId) ?? 0) + option.limitUnits > (getProduct(shop, productId)?.remaining ?? 0),
      hydrated,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
    };
  }, [shop, enriched, setQty, setSliced, clear, hydrated, isOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
