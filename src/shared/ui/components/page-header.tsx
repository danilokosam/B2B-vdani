import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import type { Manual } from "../lib/manual";
import type { Tour } from "../lib/tour";
import { HelpTip } from "./help-tip";
import { PageManual } from "./page-manual";
import { PageTour } from "./page-tour";

interface PageHeaderProps {
  readonly title: ReactNode;
  /** One sentence: what this screen is for. */
  readonly summary?: string | undefined;
  /** Short "what can I do here" points, behind the "?" button. */
  readonly tips?: readonly string[] | undefined;
  /** Name used for the help button ("Ayuda: Pedidos"). */
  readonly helpTopic?: string | undefined;
  /** Guided walk through the screen, offered as «Ver recorrido» (ADR-0029). */
  readonly tour?: Tour | undefined;
  /** Detailed guide to the screen, offered as «Manual» (ADR-0034). */
  readonly manual?: Manual | undefined;
  /** Badges or links shown next to the title. */
  readonly meta?: ReactNode;
  /** Buttons aligned to the right on wide screens. */
  readonly actions?: ReactNode;
  readonly className?: string;
}

/**
 * Title of a screen with a one-line explanation and optional tips, so that
 * anyone can tell what the page is for. The help sits outside the <h1>, so
 * the heading keeps only the title.
 */
export function PageHeader({ title, summary, tips, helpTopic, tour, manual, meta, actions, className }: PageHeaderProps) {
  return (
    <header data-tour="page-header" className={cn("flex flex-wrap items-start justify-between gap-x-6 gap-y-3", className)}>
      <div className="grid min-w-0 gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h1 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          {tips && tips.length > 0 ? (
            <HelpTip topic={helpTopic ?? (typeof title === "string" ? title : "esta página")}>
              <ul>
                {tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </HelpTip>
          ) : null}
          {tour ? <PageTour tour={tour} /> : null}
          {manual ? <PageManual manual={manual} /> : null}
          {meta}
        </div>
        {summary ? <p className="text-muted-foreground max-w-prose">{summary}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

interface SectionHeaderProps {
  readonly id?: string | undefined;
  readonly title: string;
  /** What this section is for, in a few words. */
  readonly description?: ReactNode;
  /** Extra explanation behind a "?" button. */
  readonly help?: ReactNode;
  readonly level?: 2 | 3;
  readonly actions?: ReactNode;
}

/** Heading of a section with a short description of what it does. */
export function SectionHeader({ id, title, description, help, level = 2, actions }: SectionHeaderProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="grid gap-0.5">
        <div className="flex items-center gap-1.5">
          <Heading id={id} className={level === 2 ? "text-lg font-semibold" : "text-base font-semibold"}>
            {title}
          </Heading>
          {help ? <HelpTip topic={title}>{help}</HelpTip> : null}
        </div>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
