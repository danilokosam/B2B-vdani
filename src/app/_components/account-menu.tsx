"use client";

import { Popover } from "@base-ui/react/popover";
import { ChevronDown, LogOut } from "lucide-react";

interface AccountMenuProps {
  /** Business name for customers, person's name for admins. */
  readonly name: string;
  readonly email: string;
  /** Shown above the email, e.g. "Administración". */
  readonly role?: string;
  readonly signOut: () => Promise<void>;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

/** Who is signed in and the sign-out button, behind a compact button with initials. */
export function AccountMenu({ name, email, role, signOut }: AccountMenuProps) {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label="Mi sesión"
        className="text-brand-foreground focus-visible:ring-brand-accent data-[popup-open]:bg-white/10 flex max-w-60 items-center gap-2 rounded-full py-1 pr-2 pl-1 outline-none hover:bg-white/10 focus-visible:ring-2"
      >
        <span aria-hidden className="bg-brand-accent text-brand grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold">
          {initialsOf(name)}
        </span>
        <span className="hidden truncate text-sm 2xl:inline">{name}</span>
        <ChevronDown className="size-4 shrink-0 opacity-70" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} align="end" collisionPadding={12} className="z-50">
          <Popover.Popup className="bg-popover text-popover-foreground grid w-72 max-w-[calc(100vw-1.5rem)] gap-3 rounded-xl border p-4 shadow-lg transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            <div className="grid gap-0.5">
              <Popover.Title className="font-semibold break-words">{name}</Popover.Title>
              {role ? <p className="text-primary text-xs font-medium">{role}</p> : null}
              <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">{email}</p>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                className="border-border hover:bg-muted focus-visible:ring-ring/50 flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium outline-none focus-visible:ring-3"
              >
                <LogOut className="size-4" aria-hidden />
                Cerrar sesión
              </button>
            </form>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
