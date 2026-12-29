"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { Button, RoundButton } from "./Button";
import { useDialog } from "./use-dialog";
import Wordmark from "./Wordmark";

const SCROLLED_PX = 10;
const LINK_AFTER_LINK_MS = 60;

type NavLink = { href: string; label: string };

export default function Navigation({ links }: { links: NavLink[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > SCROLLED_PX);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const overlayRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useDialog(isOpen, () => setIsOpen(false), overlayRef, toggleRef);

  const close = () => setIsOpen(false);
  const here = (href: string) => pathname === href;
  const bar = "block h-0.5 w-full origin-center transition-all";

  return (
    <>
      <nav aria-label="Main" className={`sticky top-0 z-50 border-b transition-all ${scrolled ? "border-border bg-cream/85 backdrop-blur-md" : "border-transparent bg-surface"}`}>
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-3" onClick={close}>
            <Image src="/logo-megans-sourdough.jpg" alt="" width={52} height={52} className="size-13 rounded-full object-cover shadow-(--shadow-logo)" loading="eager" />
            <Wordmark />
          </Link>

          <ul className="hidden items-center gap-1 font-brand text-sm font-semibold md:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={here(l.href) ? "page" : undefined}
                  className="relative px-4 py-2 transition-opacity after:absolute after:bottom-0 after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full hover:opacity-70 aria-[current]:text-gold-ink aria-[current]:after:bg-gold-deep"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="md:hidden">
            <RoundButton
              size={40}
              look={isOpen ? "sage" : "wash"}
              onClick={() => setIsOpen(!isOpen)}
              label={isOpen ? "Close menu" : "Open menu"}
              aria-expanded={isOpen}
              aria-controls="phone-menu"
              ref={toggleRef}
            >
              <span aria-hidden="true" className="flex h-4 w-5 flex-col justify-between *:bg-current">
                <span className={`${bar} ${isOpen ? "translate-y-1.75 rotate-45" : ""}`} />
                <span className={`${bar} ${isOpen ? "opacity-0" : ""}`} />
                <span className={`${bar} ${isOpen ? "-translate-y-1.75 -rotate-45" : ""}`} />
              </span>
            </RoundButton>
          </div>
        </div>
      </nav>

      <div
        id="phone-menu"
        ref={overlayRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        inert={!isOpen}
        className={`nav-overlay fixed inset-0 z-40 overflow-y-auto bg-sage-deep transition-all duration-300 md:hidden ${isOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <div aria-hidden="true" className="menu-glow pointer-events-none absolute inset-0 overflow-hidden" />
        <div className="relative flex min-h-full flex-col px-8 pt-24 pb-12">
          <ul className="flex flex-1 flex-col justify-center gap-1">
            {links.map((l, i) => (
              <li key={l.href} className={isOpen ? "fade-in-up" : ""} style={{ animationDelay: `${i * LINK_AFTER_LINK_MS}ms` }}>
                <Link href={l.href} onClick={close} aria-current={here(l.href) ? "page" : undefined} className="block py-2.5 font-serif text-5xl text-cream aria-[current]:text-(--gold-pale) aria-[current]:italic">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          {links.some((l) => l.href === "/order") && (
            <div className="border-t border-gold-soft/25 pt-8">
              <Button look="cream" wide href="/order" onClick={close}>
                Order Online
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
