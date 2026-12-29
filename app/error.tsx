"use client";

import { useEffect, useTransition } from "react";
import { Button } from "@/components/Button";
import { Page } from "@/components/Page";
import PageHead from "@/components/PageHead";

export default function PageDidntLoad({ error, retry }: { error: unknown; retry: () => void }) {
  const [trying, startTrying] = useTransition();
  useEffect(() => console.error("[page] It didn't load:", error), [error]);
  return (
    <Page>
      <PageHead look="message" title="This page didn’t load">
        <p className="mb-6">Please try again in a moment.</p>
        <Button aria-disabled={trying} onClick={() => startTrying(retry)}>
          {trying ? "Trying…" : "Try again"}
        </Button>
      </PageHead>
    </Page>
  );
}
