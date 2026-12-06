"use client";

import { useActionState, type ComponentProps } from "react";
import { IDLE_FORM_STATE, type FormState } from "../lib/form-state";
import { FormMessage } from "./form-message";
import { SubmitButton } from "./submit-button";

type ActionButtonProps = Omit<ComponentProps<typeof SubmitButton>, "formAction"> & {
  readonly action: (state: FormState, data: FormData) => Promise<FormState>;
  /** Asks for confirmation before submitting destructive actions. */
  readonly confirmMessage?: string;
};

/** A single-button form for commands such as archive, restore or delete, with its own feedback. */
export function ActionButton({ action, confirmMessage, children, ...props }: ActionButtonProps) {
  const [state, formAction] = useActionState(action, IDLE_FORM_STATE);
  return (
    <form
      action={formAction}
      className="grid gap-2"
      onSubmit={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) event.preventDefault();
      }}
    >
      <FormMessage state={state} />
      <SubmitButton {...props}>{children}</SubmitButton>
    </form>
  );
}
