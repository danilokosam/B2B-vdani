"use client";

import { Button } from "@/shared/ui/components/button";
import { UNEXPECTED_ERROR_MESSAGE } from "@/shared/ui/lib/form-state";

/** Unexpected failures: no technical details are shown (only the digest, for support). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-center gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Algo ha fallado</h1>
      <p className="text-muted-foreground">{UNEXPECTED_ERROR_MESSAGE}</p>
      {error.digest ? <p className="text-muted-foreground text-xs">Referencia: {error.digest}</p> : null}
      <Button onClick={reset} className="justify-self-start">
        Reintentar
      </Button>
    </main>
  );
}
