import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";

interface FormCardProps {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description?: string;
  /** A short status next to the title, e.g. «Obligatorio». */
  readonly badge?: ReactNode;
  /**
   * "fieldset" groups fields of a larger form (screen readers announce the
   * title with each field); "div" frames a form of its own.
   */
  readonly as?: "fieldset" | "div";
  readonly children: ReactNode;
  readonly className?: string;
}

/** A card that groups related fields under an icon, a title and one line of explanation. */
export function FormCard({ icon: Icon, title, description, badge, as = "fieldset", children, className }: FormCardProps) {
  const header = (
    <>
      <span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-lg">
        <Icon className="size-[1.125rem]" aria-hidden />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{title}</span>
          {badge}
        </span>
        {description ? <span className="text-muted-foreground text-sm font-normal">{description}</span> : null}
      </span>
    </>
  );
  const frame = cn("bg-card grid gap-4 rounded-xl border p-4 sm:p-5", className);

  if (as === "div") {
    return (
      <div className={frame}>
        <div className="flex items-start gap-3">{header}</div>
        <div className="grid gap-4">{children}</div>
      </div>
    );
  }
  // A floated legend is laid out like normal content, so it sits inside the card instead of on its border.
  return (
    <fieldset className={frame}>
      <legend className="float-left flex w-full items-start gap-3">{header}</legend>
      <div className="clear-both grid gap-4">{children}</div>
    </fieldset>
  );
}
