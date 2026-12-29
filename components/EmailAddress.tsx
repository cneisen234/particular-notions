"use client";

import { useState } from "react";
import { SECOND } from "@/lib/dates";
import { Button, TextButton } from "./Button";

const COPIED_SHOWS = 2 * SECOND;
// Put together here, never written whole in the page, so what crawls pages for addresses doesn't find it.
const ADDRESS = ["particularnotions", ["gmail", "com"].join(".")].join("@");

/** Megan's address, copied when it's pressed: a line of text, or a button. */
export default function EmailAddress({ variant }: { variant: "link" | "button" }) {
  const [state, setState] = useState<"ready" | "copied" | "failed">("ready");
  const copied = state === "copied";

  async function copy() {
    try {
      await navigator.clipboard.writeText(ADDRESS);
      setState("copied");
      setTimeout(() => setState("ready"), COPIED_SHOWS);
    } catch (err) {
      console.error("[email] This browser doesn't copy:", err);
      setState("failed");
    }
  }

  return (
    <>
      {variant === "button" ? (
        <Button kind="long" onClick={copy}>
          {copied ? "Copied to clipboard!" : ADDRESS}
        </Button>
      ) : (
        <TextButton look="plain" onClick={copy}>
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            {ADDRESS} <span className="text-xs text-muted">{copied ? "(copied!)" : "(click to copy)"}</span>
          </span>
        </TextButton>
      )}
      <span role="status">
        {copied && <span className="sr-only">Email address copied</span>}
        {state === "failed" && <span className="mt-1 block text-sm text-muted">Couldn’t copy it. Select the address instead.</span>}
      </span>
    </>
  );
}
