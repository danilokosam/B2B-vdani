"use client";

import { Popover } from "@base-ui/react/popover";
import { CircleHelp, Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";

interface HelpTipProps {
  /** What the help is about; read by screen readers as "Ayuda: …". */
  readonly topic: string;
  readonly children: ReactNode;
  readonly className?: string;
  /** "?" helps with a screen or section; "i" explains a term, such as a column name. */
  readonly icon?: "help" | "info";
}

/**
 * A small "?" that explains the element next to it. A popover rather than a
 * tooltip: it opens on hover with a mouse and on tap on a phone, where most
 * customers use the portal, and it can hold a short list.
 */
export function HelpTip({ topic, children, className, icon = "help" }: HelpTipProps) {
  const Icon = icon === "info" ? Info : CircleHelp;
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={250}
        aria-label={`Ayuda: ${topic}`}
        className={cn(
          "text-muted-foreground hover:text-primary focus-visible:ring-ring/50 data-[popup-open]:text-primary inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded-full outline-none focus-visible:ring-3",
          className,
        )}
      >
        <Icon className="size-4" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={6} collisionPadding={12} className="z-50">
          <Popover.Popup className="bg-popover text-popover-foreground data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 max-w-[min(22rem,calc(100vw-2rem))] rounded-lg border p-3 text-sm leading-relaxed shadow-lg transition-opacity [&_li]:ml-4 [&_li]:list-disc [&_ul]:grid [&_ul]:gap-1">
            <Popover.Title className="mb-1 font-semibold">{topic}</Popover.Title>
            <div>{children}</div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
