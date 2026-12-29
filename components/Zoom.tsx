"use client";

import { type ReactNode, useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { RoundButton } from "./Button";
import Icon from "./Icon";
import { useDialog } from "./use-dialog";

/** A photo that opens large when it's pressed. Everything around the large one closes it. */
export default function Zoom({ src, alt, children }: { src: string; alt: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const overlayRef = useRef<HTMLDivElement>(null);
  useDialog(open, close, overlayRef);

  return (
    <>
      <button type="button" aria-label={`View larger: ${alt}`} className="zoom-trigger block w-full cursor-zoom-in text-left" onClick={() => setOpen(true)}>
        {children}
      </button>

      {open &&
        createPortal(
          <div
            ref={overlayRef}
            // No blur behind it: on Android Chrome a blurred layer like this one can stop taking taps. And iPhones only
            // hear a tap on something with a pointer cursor, so the zoom-out cursor is what makes tapping it close.
            className="lightbox-in fixed inset-x-0 top-0 z-[100] flex h-screen cursor-zoom-out items-center justify-center bg-charcoal/94 pt-[max(1rem,env(safe-area-inset-top))] pr-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-4 supports-[height:100dvh]:h-dvh"
            onClick={close}
            role="dialog"
            aria-modal="true"
            aria-label={alt}
          >
            <div className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 z-[101]">
              <RoundButton size={44} look="glass" label="Close" onClick={close}>
                <Icon name="close" size={24} />
              </RoundButton>
            </div>
            <Image
              src={src}
              alt={alt}
              width={1400}
              height={1400}
              onClick={(e) => e.stopPropagation()}
              className="h-auto max-h-[85vh] w-auto max-w-[min(100%,1024px)] cursor-default rounded-lg object-contain"
              sizes="(max-width: 1024px) 100vw, 1024px"
              loading="eager"
            />
          </div>,
          document.body,
        )}
    </>
  );
}
