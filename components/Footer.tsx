import type { ReactNode } from "react";
import { nowIn } from "@/lib/dates";
import { SITE_NAME, TIME_ZONE } from "@/lib/megans-sourdough";
import type { SiteFooterColumn } from "@/lib/pilot-light";
import { TextLink } from "./Button";
import EmailAddress from "./EmailAddress";
import Title from "./Title";
import Wordmark from "./Wordmark";

export default function Footer({ columns }: { columns: SiteFooterColumn[] }) {
  return (
    <footer className="mt-auto border-t border-border bg-surface text-sm text-muted">
      <div className="container mx-auto px-4 py-12">
        <div className="mb-8 grid grid-cols-1 gap-8 md:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))]">
          <div>
            <p className="mb-3">
              <Wordmark />
            </p>
            <p className="leading-relaxed">Naturally leavened loaves and sourdough bakes — each one made by hand and baked fresh to order.</p>
          </div>
          {columns.map((c) => (
            <Column key={c.title} title={c.title}>
              <ul className="space-y-2">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <TextLink look="plain" href={l.href}>
                      {l.label}
                    </TextLink>
                  </li>
                ))}
              </ul>
            </Column>
          ))}
          <Column title="Get in Touch">
            <p className="mb-3">Questions about an order? Reach out any time:</p>
            <EmailAddress variant="link" />
          </Column>
        </div>

        <div className="flex flex-col items-center gap-2 border-t border-border pt-8 text-center sm:flex-row sm:justify-between">
          <p>
            &copy; {nowIn(TIME_ZONE, new Date()).day.slice(0, 4)} {SITE_NAME}. Baked with love by Megan.
          </p>
          <p className="text-xs">
            Website by{" "}
            <TextLink look="sage" href="https://www.kindlingdigital.org/">
              Kindling Digital
            </TextLink>
          </p>
        </div>
      </div>
    </footer>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <Title as="h2" look="column">
        {title}
      </Title>
      {children}
    </div>
  );
}
