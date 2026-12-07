import { ViewTransition } from "react";
import { cn } from "@/shared/ui/lib/utils";
import { CONTAINER, CONTENT_OFFSET, HEADER_BAR } from "./app-shell";

export const PAGE_SKELETON_VARIANTS = ["list", "cards", "detail", "form"] as const;
export type PageSkeletonVariant = (typeof PAGE_SKELETON_VARIANTS)[number];

const Bone = ({ className }: { readonly className?: string }) => <div aria-hidden className={cn("skeleton rounded-md", className)} />;

function ListBody() {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
        <Bone className="h-9" />
        <Bone className="h-9" />
        <Bone className="h-9 w-24" />
      </div>
      <Bone className="h-4 w-24" />
      <div className="grid gap-3">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="bg-card grid gap-2 rounded-lg border p-4">
            <Bone className="h-4 w-1/2" />
            <Bone className="h-3 w-3/4" />
          </div>
        ))}
      </div>
    </>
  );
}

function CardsBody() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((card) => (
        <div key={card} className="bg-card grid gap-3 rounded-xl border p-4">
          <Bone className="aspect-[4/3] w-full rounded-lg" />
          <Bone className="h-4 w-2/3" />
          <Bone className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

function DetailBody() {
  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <div className="bg-card grid gap-3 rounded-lg border p-4">
        {[0, 1, 2, 3, 4].map((line) => (
          <div key={line} className="flex items-center justify-between gap-4">
            <Bone className="h-4 w-1/2" />
            <Bone className="h-4 w-16" />
          </div>
        ))}
      </div>
      <div className="bg-card grid content-start gap-3 rounded-lg border p-4">
        <Bone className="h-4 w-1/3" />
        <Bone className="h-3 w-full" />
        <Bone className="h-3 w-5/6" />
        <Bone className="mt-2 h-9 w-full" />
      </div>
    </div>
  );
}

function FormBody() {
  return (
    <div className="bg-card grid gap-4 rounded-lg border p-4 sm:grid-cols-2">
      {[0, 1, 2, 3, 4, 5].map((field) => (
        <div key={field} className="grid gap-2">
          <Bone className="h-3 w-24" />
          <Bone className="h-9" />
        </div>
      ))}
      <Bone className="h-9 w-32" />
    </div>
  );
}

const BODIES: Record<PageSkeletonVariant, () => React.ReactNode> = { list: ListBody, cards: CardsBody, detail: DetailBody, form: FormBody };

/**
 * Shown while a private page streams in. It keeps the header bar and the
 * side menu column (same size, colour and view-transition names as
 * AppShell's), so navigating never makes them disappear, and sketches the
 * page beside them. The sketch leaves with a
 * short view transition when the content arrives (globals.css).
 */
export function PageSkeleton({ variant = "list" }: { readonly variant?: PageSkeletonVariant }) {
  const Body = BODIES[variant];
  // Outermost, so React animates it when the content replaces it.
  return (
    <ViewTransition exit="skeleton-exit" default="none">
      <div role="status" aria-live="polite" className="flex flex-1 flex-col">
        <span className="sr-only">Cargando…</span>
        <header className="bg-brand text-brand-foreground dark:border-border sticky top-0 z-30 shadow-sm dark:border-b" style={{ viewTransitionName: "site-header" }}>
          <div className={HEADER_BAR}>
            <div aria-hidden className="size-9 rounded-md bg-white/10 lg:hidden" />
            <div aria-hidden className="flex shrink-0 items-center gap-2.5">
              <span className="bg-brand-accent text-brand grid size-9 place-items-center rounded-full text-sm font-extrabold">
                PM
              </span>
              <span className="font-bold tracking-tight">Portal mayorista</span>
            </div>
            <div aria-hidden className="ml-auto flex items-center gap-2">
              <div className="size-9 rounded-full bg-white/10" />
              <div className="size-9 rounded-full bg-white/15" />
            </div>
          </div>
        </header>
        {/* Same box as SideNav: the column stays put while the page loads. */}
        <aside
          aria-hidden
          className="bg-card fixed top-14 bottom-0 left-0 z-20 hidden gap-1 border-r px-3 py-3 lg:grid lg:w-16 lg:content-start xl:w-60"
          style={{ viewTransitionName: "site-sidebar" }}
        >
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="flex h-10 items-center gap-3 px-2.5">
              <Bone className="size-5 shrink-0" />
              <Bone className="hidden h-3 w-24 xl:block" />
            </div>
          ))}
        </aside>
        <div className={cn("flex flex-1 flex-col", CONTENT_OFFSET)}>
          <div className={cn(CONTAINER, "grid flex-1 content-start gap-6 py-6 sm:py-8")} data-skeleton={variant}>
            <div className="grid gap-2">
              <Bone className="h-8 w-56 max-w-full" />
              <Bone className="h-4 w-80 max-w-full" />
            </div>
            <Body />
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
