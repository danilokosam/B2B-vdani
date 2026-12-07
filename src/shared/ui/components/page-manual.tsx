"use client";

import { Dialog } from "@base-ui/react/dialog";
import { BookOpen, Download, Lightbulb, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { manualPdfHref, sectionBeingRead, type Manual, type ManualBlock } from "../lib/manual";
import { cn } from "../lib/utils";
import { buttonVariants } from "./button";

function Block({ block }: { readonly block: ManualBlock }) {
  switch (block.kind) {
    case "text":
      return <p>{block.text}</p>;
    case "steps":
      return (
        <ol className="grid gap-2.5">
          {block.items.map((item, index) => (
            <li key={item} className="flex gap-3">
              <span className="bg-primary text-primary-foreground grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold" aria-hidden>
                {index + 1}
              </span>
              <span className="pt-0.5">{item}</span>
            </li>
          ))}
        </ol>
      );
    case "list":
      return (
        <ul className="marker:text-primary ml-5 grid list-disc gap-1.5">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "terms":
      return (
        <dl className="divide-y rounded-lg border">
          {block.items.map((item) => (
            <div key={item.term} className="grid gap-1 p-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="font-medium">{item.term}</dt>
              <dd className="text-muted-foreground">{item.text}</dd>
            </div>
          ))}
        </dl>
      );
    case "image":
      return (
        <figure className="grid gap-2">
          {/* On a phone the screenshot is small: a tap opens it at full size. */}
          <a href={block.src} target="_blank" rel="noopener" className="focus-visible:ring-ring/50 rounded-lg outline-none focus-visible:ring-3">
            <Image
              src={block.src}
              alt={block.alt}
              width={block.width}
              height={block.height}
              sizes="(min-width: 1024px) 720px, 100vw"
              className="bg-muted/30 h-auto w-full cursor-zoom-in rounded-lg border shadow-sm"
            />
          </a>
          <figcaption className="text-muted-foreground text-sm">{block.caption}</figcaption>
        </figure>
      );
    case "tip":
      return (
        <p className="border-info/40 bg-info/10 flex gap-3 rounded-lg border p-3">
          <Lightbulb className="text-info mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{block.text}</span>
        </p>
      );
    case "faq":
      return (
        <div className="grid gap-2">
          {block.items.map((item) => (
            <details key={item.question} className="group rounded-lg border">
              <summary className="hover:bg-muted/40 flex cursor-pointer list-none gap-2 rounded-lg p-3 font-medium [&::-webkit-details-marker]:hidden">
                <span className="text-primary inline-block shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden>
                  ›
                </span>
                <span>{item.question}</span>
              </summary>
              <div className="text-muted-foreground grid gap-3 border-t p-3 pl-8">
                <p className="text-foreground">{item.answer}</p>
                {item.points ? (
                  <ul className="marker:text-primary ml-4 grid list-disc gap-1.5">
                    {item.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                ) : null}
                {item.steps ? (
                  <ol className="grid gap-2">
                    {item.steps.map((step, index) => (
                      <li key={step} className="flex gap-2.5">
                        <span className="bg-primary text-primary-foreground grid size-5 shrink-0 place-items-center rounded-full text-[0.7rem] font-semibold" aria-hidden>
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      );
  }
}

/**
 * «Manual» button and the window that shows a page manual (ADR-0034): the
 * whole guide to the screen, with its contents on the side and a PDF to
 * download. Esc or the X closes it.
 */
export function PageManual({ manual }: { readonly manual: Manual }) {
  const body = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(manual.sections[0]?.id ?? "");
  const anchor = (id: string) => `manual-${manual.id}-${id}`;

  // A section chosen in the contents stays highlighted while the window scrolls to it,
  // even if its heading cannot reach the top (a short last section).
  const chosen = useRef<{ id: string; timer: number } | null>(null);

  const goTo = (id: string) => {
    if (chosen.current) window.clearTimeout(chosen.current.timer);
    chosen.current = { id, timer: window.setTimeout(() => (chosen.current = null), 1000) };
    setCurrent(id);
    document.getElementById(anchor(id))?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  const trackSection = useCallback(() => {
    const container = body.current;
    if (!container || chosen.current) return;
    const headings = manual.sections.map((section) => ({
      id: section.id,
      top: document.getElementById(`manual-${manual.id}-${section.id}`)?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY,
    }));
    const atBottom = container.scrollTop + container.clientHeight >= container.scrollHeight - 2;
    setCurrent(sectionBeingRead(headings, container.getBoundingClientRect().top + 24, atBottom));
  }, [manual]);

  const contents = (onPhone: boolean) => (
    <ol className={cn("grid gap-0.5 text-sm", onPhone && "gap-1")}>
      {manual.sections.map((section, index) => (
        <li key={section.id}>
          <button
            type="button"
            onClick={() => goTo(section.id)}
            aria-current={!onPhone && current === section.id ? "true" : undefined}
            className={cn(
              "hover:bg-muted focus-visible:ring-ring/50 flex w-full gap-2 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-3",
              !onPhone && current === section.id && "bg-primary/10 text-primary font-medium",
            )}
          >
            <span className="text-muted-foreground w-4 shrink-0 tabular-nums">{index + 1}</span>
            {section.title}
          </button>
        </li>
      ))}
    </ol>
  );

  return (
    <Dialog.Root>
      <Dialog.Trigger className={buttonVariants({ variant: "ghost", size: "sm", className: "text-muted-foreground" })}>
        <BookOpen aria-hidden />
        Manual
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50 transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <Dialog.Popup className="bg-background fixed inset-0 z-50 m-auto flex max-h-dvh max-w-5xl flex-col overflow-hidden shadow-2xl transition-[opacity,scale] data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 motion-reduce:transition-none sm:inset-4 sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl sm:border lg:inset-8 lg:max-h-[calc(100dvh-4rem)]">
          <header className="flex items-start gap-3 border-b p-4 sm:px-6">
            <span className="bg-primary/10 text-primary hidden size-10 shrink-0 place-items-center rounded-lg sm:grid">
              <BookOpen className="size-5" aria-hidden />
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5">
              <Dialog.Title className="font-heading text-lg font-semibold sm:text-xl">Manual: {manual.title}</Dialog.Title>
              <Dialog.Description className="text-muted-foreground line-clamp-2 text-sm sm:line-clamp-none">{manual.summary}</Dialog.Description>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <a href={manualPdfHref(manual)} download className={buttonVariants({ variant: "outline", size: "sm" })}>
                <Download aria-hidden />
                <span className="hidden sm:inline">Descargar PDF</span>
                <span className="sr-only sm:hidden">Descargar PDF</span>
              </a>
              <Dialog.Close aria-label="Cerrar manual" className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
                <X aria-hidden />
              </Dialog.Close>
            </div>
          </header>
          <div className="grid min-h-0 flex-1 md:grid-cols-[15rem_1fr]">
            <nav aria-label="Contenido del manual" className="hidden overflow-y-auto border-r p-3 md:block">
              <p className="text-muted-foreground px-2 pb-2 text-xs font-semibold tracking-wide uppercase">Contenido</p>
              {contents(false)}
            </nav>
            <div ref={body} onScroll={trackSection} className="overflow-y-auto overscroll-contain" data-testid="manual-body">
              <div className="mx-auto grid max-w-3xl gap-10 p-4 leading-relaxed sm:p-6">
                <nav aria-label="Contenido" className="bg-muted/30 rounded-lg border p-3 md:hidden">
                  <p className="text-muted-foreground px-2 pb-1 text-xs font-semibold tracking-wide uppercase">Contenido</p>
                  {contents(true)}
                </nav>
                {manual.sections.map((section, index) => (
                  <section key={section.id} id={anchor(section.id)} aria-labelledby={`${anchor(section.id)}-title`} className="grid scroll-mt-4 gap-4">
                    <h3 id={`${anchor(section.id)}-title`} className="flex items-baseline gap-2 border-b pb-2 text-lg font-semibold">
                      <span className="text-primary tabular-nums">{index + 1}.</span>
                      {section.title}
                    </h3>
                    {section.blocks.map((block, blockIndex) => (
                      <Block key={blockIndex} block={block} />
                    ))}
                  </section>
                ))}
              </div>
            </div>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
