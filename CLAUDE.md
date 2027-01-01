@AGENTS.md

## Decisions

- **Pre-sliced bread** (Megan's request, done 2026-12-12): an optional "Pre-slice" switch on each loaf in the cart and
  at checkout, $1 a loaf, counting every loaf in a pack (a 2-pack is $2). Products turn it on with "Can be pre-sliced"
  in Pilot Light; the price is "Pre-slicing price" in shop settings. Orders save which lines are sliced and the
  slicing charge, and the order email names it.

## Decided for this site

- The home page says "Now taking orders" also while ordering is paused: that's fine (Chris, 2026-12-27).
- The towns and ZIPs in a line with commas, and the cream boxes inside the checkout cards, are fine (Chris, 2026-12-27).

## The big pieces (built 2027-01-01, each approved by Chris)

- **The fox and the oval**, top of Home (`components/home/FoxAndLoaf.tsx`): her logo with her real loaf in the gold oval.
- **The rack** (`components/home/Rack.tsx`, `lib/rack.ts`): how many of each loaf Megan can still **bake** for a day. It's baking
  capacity, never stock: the words must say the bread is baked after the order and when it's ready.
- **Her bags** (`components/order/ProductCard.tsx`, `Packs.tsx`): pack sizes are the loaves and cookies themselves.
- **The order on her table** (`OrderTable.tsx`), in the cart. Slicing cuts the loaf; switched off, the loaf is simply whole again,
  with no animation: "you can't uncut a loaf".
- **The starter jar is free delivery** (`DeliveryJar.tsx`), and its label says so.
- **The dough** (`DoughBand.tsx`) is checkout's progress; the loaf bakes when the order is placed.
- **The green page tops** (`.page-top` in `globals.css`): green behind the whole header, off-white title, and a dusting that is
  only a mask, so it always has the exact color of the section under it. Never a fox, wheat or anything else lying on it.
- **Home ends at the rack.** The "Now taking orders" section was redundant.
- **Rejected:** the jar as an open sign, explaining the dough steps, baked-bread foxes and wheat, raw dough as an edge, and a
  pixelated or torn-looking edge.
- **Jalapeño bread has no green on its crust:** it "looks like mold".
- A new bread or cookie gets its drawing in `lib/looks.ts`, by product id. Without one it's shown in her bag with its own photo.

The scripts that made the pictures are in
`~/.claude/projects/-Users-christopherneisen-Desktop-client-websites-particular-notions/design-ideas/work/` (`site-pictures.cjs`,
`dust.cjs`, `green.cjs`), and the previews Chris picked from are beside them ("ideas" in `.claude/launch.json`).
