"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { type Ingredient, lookOf } from "@/lib/looks";
import { piecesIn, type Product } from "@/lib/inventory";
import { useCart } from "./CartProvider";
import DeliveryJar from "./DeliveryJar";

/** More than this of one thing isn't drawn: the list beside it has the numbers. */
const MOST_LOAVES = 18;
const MOST_COOKIES = 24;
const MOST_BAGS = 4;

/* Places on the table, in hundredths of its width and height: where a thing stands. */
const COLUMNS = [14, 34, 54];
const FRONT_ROW = 64;
const BACK_ROW = 36;
const ROW_STEP = 13;
const ROW_SHIFT = [0, 3, -1];
const SMALLEST_IN_BACK = 0.84;
/** The loaf in its picture: how wide and high the picture is, and where in it the loaf stands. */
const LOAF = { width: 48, height: 44.2, x: 0.42, y: 0.658 };
const PILES = { from: 27, to: 68, y: 73 };
/** Four to a layer, as they'd be set down. */
const COOKIE_LAYER = [
  [0, 0],
  [5.4, 1.2],
  [-1.2, 8],
  [4.4, 9],
];
const LAYER_UP = 3.1;
const COOKIE_WIDTH = 6.6;

/** What's baked into something lies in front of it: where, and how wide. */
const INGREDIENTS: Record<Ingredient, [left: number, top: number, width: number]> = {
  jalapeno: [9.5, 65, 11],
  cheddar: [12, 83, 13],
  herb: [0.5, 77, 10.5],
  cinnamon: [86, 76, 10],
  raisins: [78, 90, 7],
  chips: [33, 92, 7],
  caramel: [66, 92, 7],
};

const at = (left: number, top: number, width: number, zIndex: number): CSSProperties => ({ left: `${left}%`, top: `${top}%`, width: `${width}%`, zIndex });

function loafPlace(i: number, count: number): CSSProperties {
  const row = Math.floor(i / COLUMNS.length);
  const rows = Math.ceil(count / COLUMNS.length);
  const step = rows > 1 ? Math.min(ROW_STEP, (FRONT_ROW - BACK_ROW) / (rows - 1)) : 0;
  const y = FRONT_ROW - row * step;
  const size = 1 - (1 - SMALLEST_IN_BACK) * ((FRONT_ROW - y) / (FRONT_ROW - BACK_ROW));
  const x = COLUMNS[i % COLUMNS.length] + ROW_SHIFT[row % ROW_SHIFT.length];
  return at(x - LOAF.width * size * LOAF.x, y - LOAF.height * size * LOAF.y, LOAF.width * size, Math.round(y));
}

/** A loaf that's cut when it's asked for. Unasked, it's simply whole again. */
function Loaf({ picture, sliced, style }: { picture: string; sliced: boolean; style: CSSProperties }) {
  const [look, setLook] = useState<"whole" | "cutting" | "cut">(sliced ? "cut" : "whole");
  if (!sliced && look !== "whole") setLook("whole");
  useEffect(() => {
    if (!sliced || look !== "whole") return;
    let gone = false;
    const slices = new window.Image();
    slices.src = `/loaves/${picture}-cut.webp`;
    const show = () => !gone && setLook("cutting");
    slices.decode().then(show, show);
    return () => {
      gone = true;
    };
  }, [sliced, look, picture]);
  return (
    <div className="on-table loaf-box" style={style}>
      {look === "whole" ? (
        <Image src={`/loaves/${picture}.webp`} alt="" fill sizes="(min-width: 1024px) 20rem, 48vw" />
      ) : (
        <div className={look === "cutting" ? "loaf-cut loaf-cutting" : "loaf-cut"} style={{ backgroundImage: `url(/loaves/${picture}-cut.webp)` }} />
      )}
    </div>
  );
}

type Counted = { product: Product; whole: number; sliced: number };

/** The order as it stands on Megan's table: every loaf, cookie and bag in the cart, and what's baked into them. */
export default function OrderTable() {
  const { enriched, shop } = useCart();
  const counts = new Map<string, Counted>();
  for (const item of enriched) {
    const counted = counts.get(item.productId) ?? { product: item.product, whole: 0, sliced: 0 };
    counted[item.sliced ? "sliced" : "whole"] += piecesIn(item.product, item.option) * item.qty;
    counts.set(item.productId, counted);
  }

  const loaves: { key: string; picture: string; sliced: boolean }[] = [];
  const piles: { key: string; draw: (x: number) => ReactNode }[] = [];
  const baked = new Set<Ingredient>();
  for (const [id, { product, whole, sliced }] of counts) {
    const look = lookOf(id);
    look?.baked.forEach((i) => baked.add(i));
    if (look?.kind === "loaf") {
      for (let i = 0; i < whole + sliced; i++) loaves.push({ key: `${id} ${i}`, picture: look.picture, sliced: i < sliced });
    } else if (look) {
      piles.push({ key: id, draw: (x) => <Cookies key={id} picture={look.picture} count={whole + sliced} x={x} /> });
    } else {
      piles.push({ key: id, draw: (x) => <Bags key={id} product={product} count={whole + sliced} x={x} /> });
    }
  }
  const shown = loaves.slice(0, MOST_LOAVES);
  const gap = (PILES.to - PILES.from) / Math.max(1, piles.length - 1);

  return (
    <div className="order-table">
      <div aria-hidden="true">
        {shown.map(({ key, ...loaf }, i) => (
          <Loaf key={key} {...loaf} style={loafPlace(i, shown.length)} />
        ))}
        {[...baked].map((name) => {
          const [left, top, width] = INGREDIENTS[name];
          return <Image key={name} src={`/ingredients/${name}.webp`} alt="" width={460} height={300} sizes="8rem" className="on-table on-table-flat" style={at(left, top, width, FRONT_ROW)} />;
        })}
        {piles.map(({ draw }, i) => draw(piles.length > 1 ? PILES.from + gap * i : (PILES.from + PILES.to) / 2))}
      </div>
      <DeliveryJar config={shop.config} />
    </div>
  );
}

function Cookies({ picture, count, x }: { picture: string; count: number; x: number }) {
  return Array.from({ length: Math.min(MOST_COOKIES, count) }, (_, i) => {
    const [dx, dy] = COOKIE_LAYER[i % COOKIE_LAYER.length];
    const layer = Math.floor(i / COOKIE_LAYER.length);
    return <Image key={i} src={`/cookies/${picture}.webp`} alt="" width={260} height={240} sizes="5rem" className="on-table on-table-flat" style={at(x + dx, PILES.y + dy - layer * LAYER_UP, COOKIE_WIDTH, FRONT_ROW + 1 + i)} />;
  });
}

/** Something without a drawing of its own stands there in its bag, its photo in the window. */
function Bags({ product, count, x }: { product: Product; count: number; x: number }) {
  return Array.from({ length: Math.min(MOST_BAGS, count) }, (_, i) => (
    <div key={i} className="on-table small-bag" style={at(x + i * 2.4 - 2, PILES.y - 12 + i * 1.6, 9, FRONT_ROW + 1 + i)}>
      {product.imageUrl && <Image src={product.imageUrl} alt="" fill sizes="6rem" className="small-bag-photo" />}
    </div>
  ));
}
