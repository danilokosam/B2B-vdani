import Link from "next/link";
import type { ReactNode } from "react";

/** Centered layout for the public pages (sign-in, registration). */
export function PublicShell({ title, intro, children }: { readonly title: string; readonly intro?: ReactNode; readonly children: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-start gap-6 px-4 py-10">
      <Link href="/" className="text-sm font-semibold">
        Portal mayorista
      </Link>
      <div className="grid gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {intro ? <div className="text-muted-foreground">{intro}</div> : null}
      </div>
      {children}
    </main>
  );
}
