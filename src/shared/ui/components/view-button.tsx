"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./button";

/** The form's current values, to tell whether anything differs from what is shown. */
function snapshot(form: HTMLFormElement): string {
  return [...new FormData(form).entries()].map(([key, value]) => `${key}=${typeof value === "string" ? value : value.name}`).join("&");
}

/**
 * «Ver» of a filter form that shows one day. When the day shown has no data
 * (`empty`), pressing it again would only show the same empty page, so it is
 * disabled until the form differs from what is shown: another date, or
 * another option. With data it is always enabled.
 */
export function ViewButton({ empty, hint }: { readonly empty: boolean; readonly hint: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const hintId = useId();
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    const form = ref.current?.form;
    if (!empty || !form) return;
    const shown = snapshot(form);
    const update = () => setChanged(snapshot(form) !== shown);
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    return () => {
      form.removeEventListener("input", update);
      form.removeEventListener("change", update);
    };
  }, [empty]);

  const disabled = empty && !changed;
  return (
    <>
      <Button ref={ref} type="submit" disabled={disabled} aria-describedby={disabled ? hintId : undefined}>
        Ver
      </Button>
      {disabled ? (
        // Under the buttons: its own line on phones; from tablets up it floats
        // below them (the parent is `relative`), so «Ver» stays level with the date.
        <span id={hintId} className="text-muted-foreground order-last basis-full text-xs sm:absolute sm:top-full sm:mt-1 sm:whitespace-nowrap">
          {hint}
        </span>
      ) : null}
    </>
  );
}
