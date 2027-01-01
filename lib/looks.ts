// How a bake looks where it's drawn: on the rack, on the order's table and as a pack size. A product that isn't here
// (one Megan adds later) is shown in her kraft bag, with its own photo in the window.

export type Bread = "plain" | "jalapeno" | "herb" | "raisin";
type Cookie = "chocolate" | "sugar" | "caramel";
export type Ingredient = "jalapeno" | "cheddar" | "herb" | "cinnamon" | "raisins" | "chips" | "caramel";

export type Look = { kind: "loaf"; picture: Bread; baked: Ingredient[] } | { kind: "cookie"; picture: Cookie; baked: Ingredient[] };

/** By product id, as the shop's database has them. */
const LOOKS: Record<string, Look> = {
  "sourdough-sandwich-bread": { kind: "loaf", picture: "plain", baked: [] },
  "jalapeno-cheddar-sourdough-sandwich-bread": { kind: "loaf", picture: "jalapeno", baked: ["jalapeno", "cheddar"] },
  "garden-herb-sourdough-sandwich-bread": { kind: "loaf", picture: "herb", baked: ["herb"] },
  // Cinnamon raisin: made in Pilot Light, so its id is a random one.
  "ddc0ce06-077a-420a-ae6c-b1c001fb9a02": { kind: "loaf", picture: "raisin", baked: ["cinnamon", "raisins"] },
  "chocolate-chip-sourdough-cookies": { kind: "cookie", picture: "chocolate", baked: ["chips"] },
  "sugar-sourdough-cookies": { kind: "cookie", picture: "sugar", baked: [] },
  "salted-caramel-sourdough-cookies": { kind: "cookie", picture: "caramel", baked: ["caramel"] },
};

export const lookOf = (productId: string): Look | undefined => LOOKS[productId];
