import type { FormState } from "../lib/form-state";
import { Alert, AlertDescription } from "./alert";

/** Form-level feedback. Errors are announced immediately; successes politely. */
export function FormMessage({ state }: { readonly state: FormState }) {
  if (state.status === "idle" || !state.message) return null;
  const isError = state.status === "error";
  return (
    <Alert variant={isError ? "destructive" : "default"} role={isError ? "alert" : "status"}>
      <AlertDescription>{state.message}</AlertDescription>
    </Alert>
  );
}
