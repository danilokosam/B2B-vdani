import type { ReactNode } from "react";
import { PageHeader } from "@/shared/ui/components/page-header";
import { BrandMark } from "./brand";
import { PAGE_HELP, type HelpRoute } from "./page-help";
import { ThemeToggle } from "./theme-toggle";

interface PublicShellProps {
  readonly title: string;
  readonly intro?: ReactNode;
  /** Route whose help tips appear behind the "?" next to the title. */
  readonly route: HelpRoute;
  readonly children: ReactNode;
}

/** Centered layout for the public pages (sign-in, registration), with the content on a card. */
export function PublicShell({ title, intro, route, children }: PublicShellProps) {
  const help = PAGE_HELP[route];
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-start gap-6 px-4 py-8 sm:py-12">
      <div className="flex items-center justify-between gap-3">
        <BrandMark href="/" tone="dark" />
        <ThemeToggle tone="page" />
      </div>
      <div className="bg-card grid gap-6 rounded-2xl border p-5 shadow-sm sm:p-8">
        <PageHeader title={title} tips={help.tips} helpTopic={help.name} />
        {intro ? <div className="text-muted-foreground -mt-3">{intro}</div> : null}
        {children}
      </div>
    </main>
  );
}
