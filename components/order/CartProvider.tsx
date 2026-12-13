"use client";

// Cart state for the storefront. Holds the raw {productId, pack, qty} lines,
// persists them to localStorage, and re-prices/re-validates against the shop the
// page loaded from the database (so if an item sold out or its limit was lowered
// since the cart was saved, the cart self-corrects). Also hands that shop to the
// storefront and checkout (useCart().shop).
//
// A product can be in the cart once per pack (its regular pack, a 2-, 4-, 6- or
// 12-pack), and once more per pack pre-sliced (products that offer slicing);
// those lines share the product's daily limit.
//
// Also owns the cart-drawer open/close UI state so the floating cart button (and
// the checkout link) can drive it.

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

/** `pack`: 6 or 12 for a bigger pack; null for the regular one. `sliced`: pre-sliced (products that offer it). */
export type CartItem = { productId: string; pack: PackSize | null; sliced: boolean; qty: number };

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
  /** The shop as loaded for this page (settings, catalog, what's left today). */
  shop: Shop;
  items: CartItem[];
  /** Cart lines joined to their live product data (skips unknown/off items). */
  enriched: EnrichedItem[];
  /** Total quantity across all lines. */
  count: number;
  subtotalCents: number;
  /** Add qty (default 1) of a pack, pre-sliced or not; clamped to what's left of the item's daily limit. */
  add: (productId: string, pack: PackSize | null, sliced: boolean, qty?: number) => void;
  /** Set an exact qty of a line; 0 or less removes it. Clamped to the daily limit. */
  setQty: (productId: string, pack: PackSize | null, sliced: boolean, qty: number) => void;
  remove: (productId: string, pack: PackSize | null, sliced: boolean) => void;
  /** Pre-slice a line or not: it becomes the other kind (joining one already there). */
  setSliced: (productId: string, pack: PackSize | null, sliced: boolean) => void;
  clear: () => void;
  /** How much of a product's daily limit the cart holds, across all its packs. */
  limitUsed: (productId: string) => number;
  /** True once localStorage has been read (avoids SSR hydration mismatch). */
  hydrated: boolean;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

/** A cart line's identity: the product, its pack, and whether it's pre-sliced. */
export function lineKey(productId: string, pack: PackSize | null, sliced = false): string {
  return `${productId}|${pack ?? ""}|${sliced ? "sliced" : ""}`;
}

const sameLine = (i: CartItem, productId: string, pack: PackSize | null, sliced: boolean) => i.productId === productId && i.pack === pack && i.sliced === sliced;

/** Daily limit taken by the cart's other lines of this product. */
function usedByOthers(shop: Shop, items: CartItem[], productId: string, pack: PackSize | null, sliced: boolean): number {
  const product = getProduct(shop, productId);
  if (!product) return 0;
  return items.reduce((n, i) => {
    if (i.productId !== productId || sameLine(i, productId, pack, sliced)) return n;
    return n + (packOption(product, i.pack)?.limitUnits ?? 0) * i.qty;
  }, 0);
}

/**
 * Clamp a requested qty of a pack to [0, what fits in what's left of the
 * product's daily limit after the cart's other packs of it]; 0 if it can't be ordered.
 */
function clampQty(shop: Shop, items: CartItem[], productId: string, pack: PackSize | null, sliced: boolean, qty: number): number {
  const product = getProduct(shop, productId);
  if (!product || !isOrderable(product)) return 0;
  const option = packOption(product, pack);
  if (!option) return 0;
  const n = Math.floor(qty);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const room = product.remaining - usedByOthers(shop, items, productId, pack, sliced);
  return Math.max(0, Math.min(n, Math.floor(room / option.limitUnits)));
}

/**
 * Drop unknown/off items and packs no longer sold, clamp each qty to what's left, and un-slice a line whose product
 * no longer offers slicing (then joined to its unsliced line, if there is one).
 */
function reconcile(shop: Shop, items: unknown[]): CartItem[] {
  let out: CartItem[] = [];
  for (const raw of items) {
    const it = raw as Partial<CartItem>;
    if (typeof it?.productId !== "string" || typeof it.qty !== "number") continue;
    const pack = asPackSize(it.pack);
    const sliced = it.sliced === true && getProduct(shop, it.productId)?.canSlice === true;
    const had = out.find((i) => sameLine(i, it.productId!, pack, sliced))?.qty ?? 0;
    const qty = clampQty(shop, out, it.productId, pack, sliced, had + it.qty);
    out = withQty(out, it.productId, pack, sliced, qty);
  }
  return out;
}

/** Set a line's qty in place (keeping line order), append it if new, or drop it at 0. */
function withQty(items: CartItem[], productId: string, pack: PackSize | null, sliced: boolean, qty: number): CartItem[] {
  if (qty <= 0) return items.filter((i) => !sameLine(i, productId, pack, sliced));
  if (items.some((i) => sameLine(i, productId, pack, sliced))) {
    return items.map((i) => (sameLine(i, productId, pack, sliced) ? { ...i, qty } : i));
  }
  return [...items, { productId, pack, sliced, qty }];
}

export function CartProvider({ shop, children }: { shop: Shop; children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  // Load once on mount (client only), reconciling against current inventory.
  // localStorage can't be read during SSR without a hydration mismatch, so this
  // deliberately runs post-mount — the set-state-in-effect warning is expected.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage after mount
        if (Array.isArray(parsed)) setItems(reconcile(shop, parsed));
      }
    } catch {
      // Ignore corrupt/unavailable storage — start with an empty cart.
    }
    setHydrated(true);
  }, [shop]);

  // Persist after hydration.
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota/availability errors.
    }
  }, [items, hydrated]);

  const setQty = useCallback((productId: string, pack: PackSize | null, sliced: boolean, qty: number) => {
    setItems((prev) => withQty(prev, productId, pack, sliced, clampQty(shop, prev, productId, pack, sliced, qty)));
  }, [shop]);

  const add = useCallback((productId: string, pack: PackSize | null, sliced: boolean, qty = 1) => {
    setItems((prev) => {
      const s = sliced && getProduct(shop, productId)?.canSlice === true;
      const existing = prev.find((i) => sameLine(i, productId, pack, s))?.qty ?? 0;
      const clamped = clampQty(shop, prev, productId, pack, s, existing + qty);
      // Never shrink a line by adding to it.
      return clamped <= existing ? prev : withQty(prev, productId, pack, s, clamped);
    });
  }, [shop]);

  const remove = useCallback((productId: string, pack: PackSize | null, sliced: boolean) => {
    setItems((prev) => prev.filter((i) => !sameLine(i, productId, pack, sliced)));
  }, []);

  const setSliced = useCallback((productId: string, pack: PackSize | null, sliced: boolean) => {
    setItems((prev) => {
      if (sliced && getProduct(shop, productId)?.canSlice !== true) return prev;
      const from = prev.find((i) => sameLine(i, productId, pack, !sliced));
      if (!from) return prev;
      // In the line's place; one of the other kind already there is joined into it.
      const other = prev.find((i) => sameLine(i, productId, pack, sliced));
      return prev
        .filter((i) => i !== other)
        .map((i) => (i === from ? { ...i, sliced, qty: i.qty + (other?.qty ?? 0) } : i));
    });
  }, [shop]);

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

  const limitUsed = useCallback(
    (productId: string) =>
      enriched.reduce((n, i) => (i.productId === productId ? n + i.option.limitUnits * i.qty : n), 0),
    [enriched],
  );

  const count = useMemo(() => enriched.reduce((n, i) => n + i.qty, 0), [enriched]);
  const subtotalCents = useMemo(
    () => enriched.reduce((n, i) => n + i.lineTotalCents, 0),
    [enriched],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      shop,
      items,
      enriched,
      count,
      subtotalCents,
      add,
      setQty,
      remove,
      setSliced,
      clear,
      limitUsed,
      hydrated,
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
    }),
    [shop, items, enriched, count, subtotalCents, add, setQty, remove, setSliced, clear, limitUsed, hydrated, isOpen],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
