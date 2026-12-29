// Google reCAPTCHA v3 on the server: a real token, for this action, from someone who scores like a person. Without a key
// (a computer it isn't set up on) everything is let through.

import "server-only";
import { SECOND } from "@/lib/dates";

/** Google scores from 0 (a robot) to 1. */
const LIKELY_A_PERSON = 0.5;

export const NOT_HUMAN = "Couldn’t verify you’re human. Please refresh and try again.";

export async function isHuman(request: Request, token: unknown, action: string): Promise<boolean> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token) return false;

  const minScore = Number(process.env.RECAPTCHA_MIN_SCORE ?? LIKELY_A_PERSON);
  const body = new URLSearchParams({ secret, response: token });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (ip) body.set("remoteip", ip);

  let data: { success: boolean; score?: number; action?: string };
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(10 * SECOND),
    });
    data = (await res.json()) as typeof data;
  } catch (err) {
    console.error("[recaptcha] Google couldn't be reached:", err);
    return false;
  }
  return data.success && (data.action ?? action) === action && (data.score ?? 1) >= minScore;
}
