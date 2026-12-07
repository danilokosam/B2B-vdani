/**
 * Guided tours of a page (ADR-0029). A tour is plain data: each step points
 * at elements marked `data-tour="<name>"`. The texts are rendered as HTML by
 * the tour library, so they must stay fixed, plain text written here, never
 * user data.
 */
export interface TourStep {
  /** data-tour names or "section:<heading id>", in order of preference: the first one on screen is used. */
  readonly targets: readonly string[];
  readonly title: string;
  readonly description: string;
}

export interface Tour {
  /** Unique across pages: the browser remembers the tour by it. */
  readonly id: string;
  /** Raise it when the steps change, so everyone sees the tour again. */
  readonly version: number;
  readonly steps: readonly TourStep[];
}

export interface VisibleTourStep<E> {
  readonly element: E;
  readonly title: string;
  readonly description: string;
}

export const tourStorageKey = (tour: Pick<Tour, "id" | "version">): string => `tour:${tour.id}:v${tour.version}`;

const SECTION_PREFIX = "section:";

/**
 * "section:<id>" is the <section> labelled by the heading with that id (the
 * pages already label their sections); any other name is a data-tour marker.
 */
export function tourSelector(name: string): string {
  if (name.startsWith(SECTION_PREFIX)) return `section[aria-labelledby="${name.slice(SECTION_PREFIX.length)}"]`;
  return `[data-tour="${name}"]`;
}

/**
 * The steps that can be shown now. A phone shows cards instead of table
 * columns, and an empty list has no rows: such steps fall back to their next
 * target, or are skipped, instead of pointing at nothing.
 */
export function visibleTourSteps<E>(tour: Tour, findVisible: (name: string) => E | null): VisibleTourStep<E>[] {
  return tour.steps.flatMap((step) => {
    for (const name of step.targets) {
      const element = findVisible(name);
      if (element !== null) return [{ element, title: step.title, description: step.description }];
    }
    return [];
  });
}
