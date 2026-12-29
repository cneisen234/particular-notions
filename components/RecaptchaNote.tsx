// Google's required notice wherever reCAPTCHA protects a form; it stands in for
// the floating badge, which is hidden (globals.css) so it never covers the page.

import { TextLink } from "./Button";

export function RecaptchaNote() {
  return (
    <>
      Protected by reCAPTCHA. The Google{' '}
      <TextLink look="underlined" href="https://policies.google.com/privacy">
        Privacy Policy
      </TextLink>{' '}
      and{' '}
      <TextLink look="underlined" href="https://policies.google.com/terms">
        Terms of Service
      </TextLink>{' '}
      apply.
    </>
  );
}
