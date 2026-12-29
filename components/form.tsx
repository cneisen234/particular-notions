"use client";

// The site's one form and its boxes. A page says what it asks and what's wrong with it; the rest is done here: what's
// wrong stands at its box, the first one gets the cursor, and it's sent once however often the button is pressed.

import { createContext, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import type { Problems } from "@/lib/details";
import type { Refused } from "@/lib/refuse";
import { Button, TextButton } from "./Button";
import { RecaptchaNote } from "./RecaptchaNote";

const Wrong = createContext<Problems>({});
/** Whether what has to be filled in carries a star: only where something else doesn't have to be. */
const Starred = createContext(false);

/** `problems`: what's wrong now, by box. `send`: what to say when it didn't go through, nothing when it did. */
export function useForm(problems: Problems, send: () => Promise<Refused | undefined>) {
  const [tried, setTried] = useState(0);
  const [sending, setSending] = useState(false);
  const [refused, setRefused] = useState<Refused>();
  const busy = useRef(false);

  async function submit() {
    if (busy.current) return;
    setRefused(undefined);
    setTried((n) => n + 1);
    if (Object.keys(problems).length) return;
    busy.current = true;
    setSending(true);
    try {
      const answer = await send();
      setRefused(answer);
      setTried((n) => (answer ? n + 1 : 0));
    } catch (err) {
      console.error("[form] sending failed:", err);
      setRefused({ ok: false, message: "Something went wrong. Please try again." });
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return { submit, sending, tried, message: refused?.message, refresh: refused?.refresh, wrong: tried ? { ...refused?.problems, ...problems } : {} };
}

/** `pays`: its button costs money, so only a press on the button sends it, never Enter in a box. */
export function Form({ form, starred = false, pays = false, children, className }: { form: ReturnType<typeof useForm>; starred?: boolean; pays?: boolean; children: ReactNode; className: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const { tried } = form;
  useEffect(() => {
    if (tried) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-wrong]')?.focus();
  }, [tried]);
  return (
    <form
      ref={ref}
      noValidate
      className={className}
      onKeyDown={(e) => {
        if (pays && e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void form.submit();
      }}
    >
      <Starred value={starred}>
        <Wrong value={form.wrong}>{children}</Wrong>
      </Starred>
    </form>
  );
}

/** Beside what only a fresh page can fix. What's typed is still there after it (use-kept.ts). */
export const RefreshButton = () => (
  <TextButton look="sage" onClick={() => window.location.reload()}>
    Refresh the page
  </TextButton>
);

/** The button that sends it, and under it what's to know, so nothing moves the button. */
export function FormFoot({ form, sending, children, note }: { form: ReturnType<typeof useForm>; sending: string; children: ReactNode; note?: string }) {
  return (
    <div className="text-center">
      <Button type="submit" aria-disabled={form.sending} wide>
        {form.sending ? sending : children}
      </Button>
      <div role="alert">{form.message && <p className="problem mt-3">{form.message}</p>}</div>
      {form.refresh && <RefreshButton />}
      {note && <p className="mt-3 text-xs text-muted">{note}</p>}
      <p className={`text-xs text-muted ${note ? "mt-2" : "mt-5"}`}>
        <RecaptchaNote />
      </p>
    </div>
  );
}

/** What's wrong with something that isn't a box (a calendar): said there, and it takes the cursor. */
export function Problem({ of }: { of: string }) {
  const words = useContext(Wrong)[of];
  return words ? (
    <p data-wrong tabIndex={-1} role="alert" className="problem">
      {words}
    </p>
  ) : null;
}

type Given = { label: string; name: string; value: string; onChange: (value: string) => void; required?: boolean; optional?: boolean; /** Good news about what's typed. */ good?: string };
type BoxProps<Tag extends "input" | "select" | "textarea"> = Given & Omit<ComponentProps<Tag>, keyof Given | "className" | "type" | "id">;

function useBox({ label, name, required, optional, good }: Omit<Given, "value" | "onChange">) {
  const id = useId();
  const words = useContext(Wrong)[name];
  const starred = useContext(Starred);
  const says = words ?? good;
  return {
    box: { id, name, className: "box", "aria-required": required, "aria-invalid": words ? true : undefined, "aria-describedby": says ? `${id}-says` : undefined },
    around: (box: ReactNode) => (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-semibold">
          {label}
          {required && starred && (
            <span aria-hidden="true" className="text-gold-ink">
              {" "}
              *
            </span>
          )}
          {optional && " (optional)"}
        </label>
        {box}
        {says && (
          <p id={`${id}-says`} role={words ? undefined : "status"} className={`mt-1.5 ${words ? "problem" : "text-sm font-semibold text-sage-text"}`}>
            {says}
          </p>
        )}
      </div>
    ),
  };
}

const KINDS = {
  text: {},
  email: { type: "email", inputMode: "email", autoCapitalize: "none", autoComplete: "email", spellCheck: false },
  phone: { type: "tel", inputMode: "tel", autoComplete: "tel" },
  code: { autoCapitalize: "characters", autoComplete: "off", spellCheck: false },
} as const satisfies Record<string, ComponentProps<"input">>;

export function TextBox({ kind = "text", label, name, value, onChange, required, optional, good, ...rest }: BoxProps<"input"> & { kind?: keyof typeof KINDS }) {
  const { box, around } = useBox({ label, name, required, optional, good });
  return around(<input {...KINDS[kind]} {...rest} {...box} value={value} onChange={(e) => onChange(e.target.value)} />);
}

export function LongBox({ label, name, value, onChange, required, optional, good, ...rest }: BoxProps<"textarea">) {
  const { box, around } = useBox({ label, name, required, optional, good });
  return around(<textarea {...rest} {...box} value={value} onChange={(e) => onChange(e.target.value)} />);
}

export function ChoiceBox({ options, label, name, value, onChange, required, optional, good, ...rest }: BoxProps<"select"> & { options: { value: string; label: string }[] }) {
  const { box, around } = useBox({ label, name, required, optional, good });
  return around(
    <select {...rest} {...box} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>,
  );
}
