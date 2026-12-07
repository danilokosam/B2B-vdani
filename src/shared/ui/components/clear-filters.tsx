import { X } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "./button";

/**
 * «Limpiar filtros», next to a filter form's submit button. A plain link to
 * the list without parameters, so it works without JavaScript. Hidden when
 * no filter is on: there would be nothing to clear.
 */
export function ClearFilters({ href, active }: { readonly href: string; readonly active: boolean }) {
  if (!active) return null;
  return (
    <Link href={href} className={buttonVariants({ variant: "ghost", className: "text-muted-foreground" })}>
      <X aria-hidden />
      Limpiar filtros
    </Link>
  );
}
