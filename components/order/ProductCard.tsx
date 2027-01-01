"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { isOrderable, packName, packOptions, type PackSize, type Product } from "@/lib/inventory";
import { formatCents } from "@/lib/money";
import { Button } from "../Button";
import Icon from "../Icon";
import Stepper from "../Stepper";
import Title from "../Title";
import { useCart } from "./CartProvider";
import Packs from "./Packs";
import Seal from "./Seal";
import WhyFull from "./WhyFull";

/** What's behind the bag's window. `eager`: on screen as the menu opens. A photo that's missing or broken shows a loaf. */
function InTheWindow({ product, eager }: { product: Product; eager: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="bag-window">
      {product.imageUrl && !failed ? (
        <Image
          src={product.imageUrl}
          alt={product.name}
          fill
          sizes="(min-width: 1024px) 22rem, (min-width: 640px) 45vw, 90vw"
          className="object-cover"
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-gold-soft">
          <Icon name="loaf" size={72} line={2.5} />
        </span>
      )}
    </div>
  );
}

/** A product in Megan's kraft bag. Once some are in the cart, the bag is folded over and has its sticker. */
export default function ProductCard({ product, eager }: { product: Product; eager: boolean }) {
  const { enriched, setQty, isFull } = useCart();
  const orderable = isOrderable(product);
  const options = packOptions(product);
  const [pack, setPack] = useState<PackSize | null>(null);
  // A bag that was filled before this page opened is shut from the start: only a press folds one.
  const [touched, setTouched] = useState(false);
  const filled = enriched.some((i) => i.productId === product.id);
  const option = options.find((o) => o.size === pack) ?? options[0];
  const lines = enriched.filter((i) => i.productId === product.id && i.pack === option.size);
  const inCart = lines.reduce((n, i) => n + i.qty, 0);
  const slicedInCart = lines.find((i) => i.sliced)?.qty ?? 0;
  const full = isFull(product.id, option);
  const name = packName(product, option.size);
  // It counts this size pre-sliced or not (that's chosen in the cart), adds it unsliced, and takes off the unsliced ones first.
  const setInCart = (count: number) => {
    setTouched(true);
    const line = { productId: product.id, pack: option.size };
    setQty({ ...line, sliced: false }, count - slicedInCart);
    if (count < slicedInCart) setQty({ ...line, sliced: true }, count);
  };

  // "Add" and the − + take each other's place: the cursor goes along.
  const addRef = useRef<HTMLButtonElement>(null);
  const lessRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    [addRef, moreRef, lessRef].find((r) => r.current && !r.current.disabled)?.current?.focus();
  }, [inCart]);

  return (
    <article className={`bag ${filled ? "bag-shut" : ""} ${touched ? "bag-folds" : ""}`}>
      <div className="bag-flap" aria-hidden="true" />
      <Seal />
      <div className="bag-front">
        <div className={orderable ? "" : "opacity-60"}>
          <InTheWindow product={product} eager={eager} />
        </div>
        {!orderable && <span className="absolute top-5 right-8 rounded-full bg-charcoal px-3 py-1 font-brand text-xs font-semibold text-surface">Sold out</span>}

        <div className="bag-label">
          <Title as="h3" look="product">
            {product.name}
          </Title>
          <p className="mb-4 flex-1 text-sm leading-relaxed text-muted">{product.description}</p>

          {options.length > 1 && (
            <div className="mb-4">
              <Packs product={product} options={options} chosen={option} disabled={!orderable} onChoose={setPack} />
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="font-serif text-3xl leading-none">{formatCents(option.priceCents)}</span>
            <span className="sr-only" aria-live="polite">
              {inCart > 0 ? `${inCart} ${name} in your cart` : ""}
            </span>

            {!orderable ? (
              <span className="text-sm text-muted">Unavailable</span>
            ) : inCart === 0 ? (
              <Button
                kind="small"
                ref={addRef}
                onClick={() => {
                  refocus.current = true;
                  setInCart(1);
                }}
                disabled={full}
                aria-label={`Add ${name}`}
              >
                Add
              </Button>
            ) : (
              // As high as "Add", so the card doesn't move when they change places.
              <div className="-my-px">
                <Stepper
                  count={inCart}
                  name={name}
                  full={full}
                  lessRef={lessRef}
                  moreRef={moreRef}
                  onChange={(count) => {
                    if (count === 0) refocus.current = true;
                    setInCart(count);
                  }}
                />
              </div>
            )}
          </div>

          {orderable && (
            <div className="text-right">
              <WhyFull product={product} option={option} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
