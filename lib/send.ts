// How every form on the site is sent: with Google's robot check, and always with an answer to show.

import { getRecaptchaToken, RECAPTCHA_UNAVAILABLE } from "@/lib/recaptcha-client";
import type { Refused } from "@/lib/refuse";

export async function sendForm<Said = unknown>(to: string, action: string, body: object): Promise<({ ok: true } & Said) | Refused> {
  const token = await getRecaptchaToken(action).catch((err) => {
    console.error("[send] The robot check didn't load:", err);
    return null;
  });
  if (!token) return { ok: false, message: RECAPTCHA_UNAVAILABLE, refresh: true };
  try {
    const res = await fetch(to, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, token }) });
    return await res.json();
  } catch (err) {
    console.error("[send] No answer:", err);
    return { ok: false, unclear: true, message: "We didn’t get an answer. Check your connection and try again." };
  }
}
