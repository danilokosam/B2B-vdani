"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";

type SubmitButtonProps = ComponentProps<typeof Button> & { readonly pendingLabel?: string };

/** Disables itself while the enclosing form is submitting, to prevent double submissions. */
export function SubmitButton({ children, pendingLabel = "Enviando…", disabled, ...props }: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || disabled} aria-busy={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
