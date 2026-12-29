"use client";

// Square's card field. The card is typed into Square's own frame and comes back as a one-time token, so its number never
// touches this site.

import { useEffect, useRef, useState } from "react";

type TokenizeResult = { status: string; token?: string };
type SquareCardInstance = {
  attach: (selector: string) => Promise<void>;
  tokenize: () => Promise<TokenizeResult>;
  destroy?: () => Promise<boolean>;
};
type SquarePayments = { card: (options?: { style?: Record<string, Record<string, string>> }) => Promise<SquareCardInstance> };
type SquareSdk = { payments: (appId: string, locationId: string) => SquarePayments };
declare global {
  interface Window {
    Square?: SquareSdk;
  }
}

const SDK_URL = {
  sandbox: "https://sandbox.web.squarecdn.com/v1/square.js",
  production: "https://web.squarecdn.com/v1/square.js",
};

/** Square's field, outlined like the site's own boxes. */
function cardStyle(): Record<string, Record<string, string>> {
  const css = getComputedStyle(document.documentElement);
  return { ".input-container": { borderColor: css.getPropertyValue("--field-border").trim(), borderRadius: css.getPropertyValue("--radius-field").trim() } };
}

export type SquareConfig = { appId: string; locationId: string; env: string };

/** The field fills #square-card while `enabled`. `tokenize`: the card as a one-time token, or what's wrong with it. */
export function useSquareCard(config: SquareConfig, enabled: boolean) {
  const cardRef = useRef<SquareCardInstance | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    async function init() {
      if (!config.appId || !config.locationId) throw new Error("not configured");
      const url = SDK_URL[config.env === "production" ? "production" : "sandbox"];
      if (!window.Square) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement("script");
          s.src = url;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error("Failed to load payment form."));
          document.head.appendChild(s);
        });
      }
      if (cancelled || !window.Square) return;
      const payments = window.Square.payments(config.appId, config.locationId);
      const card = await payments.card({ style: cardStyle() }).catch(() => payments.card());
      await card.attach("#square-card");
      if (cancelled) {
        await card.destroy?.();
        return;
      }
      cardRef.current = card;
      setReady(true);
    }
    init().catch((err) => {
      console.error("[card] The card field didn't load:", err);
      setLoadError("Couldn’t load the card field. Please refresh the page.");
    });
    return () => {
      cancelled = true;
      void cardRef.current?.destroy?.();
      cardRef.current = null;
      setReady(false);
    };
  }, [config.appId, config.locationId, config.env, enabled]);

  async function tokenize(): Promise<{ token: string } | { error: string }> {
    if (!cardRef.current) return { error: "The card field isn’t ready yet. Give it a moment and try again." };
    const result = await cardRef.current.tokenize();
    if (result.status !== "OK" || !result.token) return { error: "Check your card’s details above." };
    return { token: result.token };
  }

  return { ready, loadError, tokenize };
}
