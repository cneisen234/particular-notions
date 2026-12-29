"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { asPackSize, isOrderable, packName, packOptions, type PackSize, type Product } from "@/lib/inventory";
import { formatCents } from "@/lib/money";
import { Button } from "../Button";
import { Card } from "../Card";
import { ChoiceBox } from "../form";
import Icon from "../Icon";
import Stepper from "../Stepper";
import Title from "../Title";
import { useCart } from "./CartProvider";
import WhyFull from "./WhyFull";

/** `eager`: on screen as the menu opens. A photo that's missing or broken shows a loaf. */
function ProductImage({ product, eager }: { product: Product; eager: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-sage-soft">
      {product.imageUrl && !failed ? (
        <Image
          src={product.imageUrl}
          alt={product.name}
          fill
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-contain p-3"
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-sage-deep/70">
          <Icon name="loaf" size={72} line={2.5} />
        </span>
      )}
    </div>
  );
}

export default function ProductCard({ product, eager }: { product: Product; eager: boolean }) {
  const { enriched, setQty, isFull } = useCart();
  const orderable = isOrderable(product);
  const options = packOptions(product);
  const [pack, setPack] = useState<PackSize | null>(null);
  const option = options.find((o) => o.size === pack) ?? options[0];
  const lines = enriched.filter((i) => i.productId === product.id && i.pack === option.size);
  const inCart = lines.reduce((n, i) => n + i.qty, 0);
  const slicedInCart = lines.find((i) => i.sliced)?.qty ?? 0;
  const full = isFull(product.id, option);
  const name = packName(product, option.size);
  // It counts this size pre-sliced or not (that's chosen in the cart), adds it unsliced, and takes off the unsliced ones first.
  const setInCart = (count: number) => {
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
    <Card className="flex flex-col overflow-hidden">
      <div className="relative">
        <div className={orderable ? "" : "opacity-60"}>
          <ProductImage product={product} eager={eager} />
        </div>
        {!orderable && <span className="absolute top-3 right-3 rounded-full bg-charcoal px-3 py-1 font-brand text-xs font-semibold text-surface">Sold out</span>}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <Title as="h3" look="product">
          {product.name}
        </Title>
        <p className="mb-4 flex-1 text-sm leading-relaxed text-muted">{product.description}</p>

        {options.length > 1 && (
          <div className="mb-4">
            <ChoiceBox
              label="Size"
              name="size"
              disabled={!orderable}
              options={options.map((o) => ({ value: String(o.size ?? ""), label: `${o.label} — ${formatCents(o.priceCents)}` }))}
              value={String(option.size ?? "")}
              onChange={(size) => setPack(asPackSize(Number(size)))}
            />
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="font-brand text-lg font-semibold text-sage-text">{formatCents(option.priceCents)}</span>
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
    </Card>
  );
}
