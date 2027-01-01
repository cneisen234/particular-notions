import Image from "next/image";
import { piecesIn, type PackOption, type PackSize, type Product } from "@/lib/inventory";
import { type Look, lookOf } from "@/lib/looks";
import { formatShort } from "@/lib/money";
import Icon from "../Icon";

/** How wide a piece is drawn, in pixels: smaller the more there are. */
const LOAF_WIDTHS = [60, 42, 34];
const PIECE_WIDTHS = [30, 30, 24, 21, 21, 15];

const widthOf = (widths: number[], pieces: number) => widths[Math.min(Math.ceil(pieces / (widths === LOAF_WIDTHS ? 1 : 2)), widths.length) - 1];

function Piece({ look, width }: { look: Look | undefined; width: number }) {
  if (!look) return <Icon name="loaf" size={width} line={3} />;
  const [src, height] = look.kind === "loaf" ? [`/loaves/${look.picture}-small.webp`, 120] : [`/cookies/${look.picture}.webp`, 220];
  return <Image src={src} alt="" width={220} height={height} sizes={`${width}px`} style={{ width }} />;
}

type Props = { product: Product; options: PackOption[]; chosen: PackOption; disabled: boolean; onChoose: (size: PackSize | null) => void };

/** How many to buy at once. Each choice is the loaves or cookies themselves. */
export default function Packs({ product, options, chosen, disabled, onChoose }: Props) {
  const look = lookOf(product.id);
  return (
    <div role="group" aria-label={`Size of ${product.name}`} className="packs">
      {options.map((option) => {
        const pieces = piecesIn(product, option);
        const width = widthOf(look?.kind === "loaf" ? LOAF_WIDTHS : PIECE_WIDTHS, pieces);
        return (
          <button type="button" key={option.label} aria-pressed={option.size === chosen.size} disabled={disabled} onClick={() => onChoose(option.size)} className="pack">
            <span className="pack-pile" aria-hidden="true">
              {Array.from({ length: pieces }, (_, i) => (
                <Piece key={i} look={look} width={width} />
              ))}
            </span>
            {option.label}
            <span className="font-normal text-muted">{formatShort(option.priceCents)}</span>
          </button>
        );
      })}
    </div>
  );
}
