import Link from "next/link";
import { cn } from "@/shared/ui/lib/utils";

interface BrandMarkProps {
  readonly href: string;
  readonly subtitle?: string | undefined;
  /** "light" on the dark header; "dark" on cream pages. */
  readonly tone?: "light" | "dark";
}

/** Portal name with a simple monogram; the company logo is only used on documents. */
export function BrandMark({ href, subtitle, tone = "light" }: BrandMarkProps) {
  return (
    <Link href={href} className="group flex shrink-0 items-center gap-2.5 rounded-md whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-brand-accent">
      <span
        aria-hidden
        className="bg-primary text-primary-foreground ring-brand-accent/70 grid size-9 place-items-center rounded-full text-sm font-extrabold tracking-tight ring-2"
      >
        PM
      </span>
      <span className="grid leading-tight">
        <span className={cn("font-bold tracking-tight", tone === "light" ? "text-brand-foreground" : "text-foreground")}>
          Portal mayorista
        </span>
        {subtitle ? (
          <span className={cn("text-xs", tone === "light" ? "text-brand-accent" : "text-primary")}>{subtitle}</span>
        ) : null}
      </span>
    </Link>
  );
}
