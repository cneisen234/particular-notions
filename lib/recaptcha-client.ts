// reCAPTCHA v3 in the browser: the script is loaded once for the whole site (root
// layout); each form asks for a token tied to its action, and the server checks
// it (lib/recaptcha.ts). Without keys the forms refuse rather than go unprotected.

export const RECAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (siteKey: string, opts: { action: string }) => Promise<string>;
    };
  }
}

/** A token for this action; rejects when reCAPTCHA isn't available. */
export function getRecaptchaToken(action: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const g = window.grecaptcha;
    if (!g || !RECAPTCHA_SITE_KEY) return reject(new Error("recaptcha-unavailable"));
    g.ready(() => g.execute(RECAPTCHA_SITE_KEY, { action }).then(resolve).catch(reject));
  });
}

export const RECAPTCHA_UNAVAILABLE = "Spam protection isn’t ready yet. Please refresh and try again.";
