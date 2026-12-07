"use client";

import type { Config, Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { Signpost } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { tourSelector, tourStorageKey, visibleTourSteps, type Tour } from "../lib/tour";
import { Button } from "./button";

/** Waits out the page-enter view transition, so the first step lands on the settled page. */
const START_DELAY_MS = 400;

const SPANISH: Config = {
  showProgress: true,
  progressText: "{{current}} de {{total}}",
  nextBtnText: "Siguiente",
  prevBtnText: "Anterior",
  doneBtnText: "Terminar",
  closeBtnLabel: "Cerrar recorrido",
  popoverClass: "page-tour",
  stagePadding: 6,
  stageRadius: 8,
  overlayOpacity: 0.55,
};

/** First element with this name that is actually on screen (a phone hides the table, a laptop the cards). */
function findVisible(name: string): Element | null {
  for (const element of document.querySelectorAll(tourSelector(name))) {
    if (element.getClientRects().length > 0) return element;
  }
  return null;
}

function hasSeen(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    // Storage blocked: never start on its own, or it would start on every visit.
    return true;
  }
}

function markSeen(key: string): void {
  try {
    localStorage.setItem(key, "seen");
  } catch {
    // Storage blocked: nothing to remember.
  }
}

/**
 * "Ver recorrido": a guided walk through the page (ADR-0029). It starts on
 * its own the first time this browser opens the page, and can be replayed
 * from the button at any time. Driver.js is loaded only when a tour runs.
 */
export function PageTour({ tour }: { readonly tour: Tour }) {
  const active = useRef<Driver | null>(null);
  const key = tourStorageKey(tour);

  const start = useCallback(async () => {
    const steps = visibleTourSteps(tour, findVisible);
    if (steps.length === 0) return;
    const { driver } = await import("driver.js");
    // Seen once it has really started (not on mount: React may mount twice in development).
    markSeen(key);
    active.current?.destroy();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const instance = driver({
      ...SPANISH,
      animate: !still,
      smoothScroll: !still,
      steps: steps.map((step) => ({ element: step.element, popover: { title: step.title, description: step.description } })),
      onDestroyed: () => {
        active.current = null;
      },
    });
    active.current = instance;
    instance.drive();
  }, [tour, key]);

  useEffect(() => {
    const timer = hasSeen(key)
      ? undefined
      : window.setTimeout(() => {
          // Someone who already opened a window (such as the manual) is not interrupted;
          // the tour stays unseen and starts on the next visit. Only a window on screen
          // counts: the phone menu and the previous page stay in the DOM, hidden.
          const windowOpen = [...document.querySelectorAll('[role="dialog"]')].some((element) => element.checkVisibility());
          if (windowOpen) return;
          void start();
        }, START_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      // Leaving the page ends its tour.
      active.current?.destroy();
    };
  }, [key, start]);

  return (
    <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => void start()}>
      <Signpost aria-hidden />
      Ver recorrido
    </Button>
  );
}
