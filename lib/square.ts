// The shop's Square account, from the environment (.env.example). Going live is SQUARE_ENV=production with production keys.

import "server-only";
import type { SquareAccount } from "@/lib/pilot-light";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}. Copy .env.example to .env.local and fill in your Square values.`);
  return value;
}

export const squareAccount = (): SquareAccount => ({
  token: required("SQUARE_ACCESS_TOKEN"),
  locationId: required("SQUARE_LOCATION_ID"),
  environment: process.env.SQUARE_ENV?.toLowerCase() === "production" ? "production" : "sandbox",
});
