import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NOTIFICATION_PAGE_SIZE, NOTIFICATION_STATUSES, type NotificationStatus } from "@/modules/notifications";
import { explainNotificationCode, NOTIFICATION_KIND_LABELS, NOTIFICATION_STATUS_LABELS } from "@/modules/notifications/presentation/labels";
import { getContainer } from "@/server/container";
import { ActionButton } from "@/shared/ui/components/action-button";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { SelectField } from "@/shared/ui/components/form-field";
import { PageHeader } from "@/shared/ui/components/page-header";
import { PageSkeleton } from "../../_components/page-skeleton";
import { formatDateTime } from "@/shared/ui/lib/format";
import { AppShell } from "../../_components/app-shell";
import { requireAdminPage } from "../../_components/guards";
import { helpFor } from "../../_components/page-help";
import { retryNotificationAction } from "./actions";
import { ClearFilters } from "@/shared/ui/components/clear-filters";
import { hasActiveFilters } from "@/shared/ui/lib/filters";

export const metadata: Metadata = { title: "Correos" };

type SearchParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined): string => (Array.isArray(value) ? (value[0] ?? "") : (value ?? ""));

const STATUS_VARIANTS: Record<NotificationStatus, "success" | "destructive" | "warning" | "outline"> = {
  SENT: "success",
  FAILED: "destructive",
  PENDING: "warning",
  SKIPPED: "outline",
};

export default function NotificationsPage({ searchParams }: PageProps<"/admin/correos">) {
  return (
    <Suspense fallback={<PageSkeleton variant="list" />}>
      <NotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NotificationsContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const status = first(params.status);
  const container = getContainer();
  const result = await container.notifications.list(session, { status, page: first(params.page) });
  if (!result.ok) throw new Error(result.error.code);
  const { items, total, page } = result.value;
  const totalPages = Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE));
  const pageHref = (target: number) => `/admin/correos?${new URLSearchParams({ ...(status ? { status } : {}), page: String(target) }).toString()}`;

  return (
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Correos enviados" {...helpFor("/admin/correos")} />
        {!container.notifications.sendingEnabled ? (
          <Alert variant="warning">
            <AlertTitle>El envío de correos está desactivado</AlertTitle>
            <AlertDescription>Los correos se registran aquí como «No enviado». Se activará cuando se configure el servicio de correo.</AlertDescription>
          </Alert>
        ) : null}
        <form method="get" data-tour="filters" className="grid gap-3 sm:grid-cols-[220px_auto] sm:items-end">
          <SelectField
            name="status"
            label="Estado"
            placeholder="Todos"
            options={NOTIFICATION_STATUSES.map((value) => ({ value, label: NOTIFICATION_STATUS_LABELS[value] }))}
            defaultValue={status}
          />
<div className="flex flex-wrap items-center gap-2">
            <Button type="submit">Filtrar</Button>
            <ClearFilters href="/admin/correos" active={hasActiveFilters(params, ["status"])} />
          </div>
        </form>
        <p className="text-muted-foreground text-sm">{total === 1 ? "1 correo" : `${total} correos`}</p>
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">No hay correos con ese filtro.</p>
        ) : (
          <ul className="grid gap-3" aria-label="Correos" data-tour="email-list">
            {items.map((entry) => {
              const explanation = explainNotificationCode(entry.status === "SENT" ? null : entry.lastErrorCode);
              const subject = entry.payload.orderNumber ?? entry.payload.businessName;
              return (
                <li key={entry.id} className="bg-card grid gap-2 rounded-lg border p-4 sm:grid-cols-[1fr_auto] sm:items-start" data-testid="notification-row">
                  <div className="grid gap-1 text-sm">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{NOTIFICATION_KIND_LABELS[entry.kind]}</span>
                      {subject ? <span className="text-muted-foreground">· {subject}</span> : null}
                      <Badge variant={STATUS_VARIANTS[entry.status]}>{NOTIFICATION_STATUS_LABELS[entry.status]}</Badge>
                    </p>
                    <p className="text-muted-foreground [overflow-wrap:anywhere]">
                      {entry.recipient ? `Para ${entry.recipient}` : "Sin destinatario"} · {formatDateTime(entry.createdAt)}
                      {entry.attempts > 1 ? ` · ${entry.attempts} intentos` : ""}
                    </p>
                    {explanation ? <p className={entry.status === "FAILED" ? "text-destructive" : "text-muted-foreground"}>{explanation}</p> : null}
                  </div>
                  {entry.status === "FAILED" ? (
                    <ActionButton action={retryNotificationAction.bind(null, entry.id)} variant="outline" size="sm">
                      Reintentar
                    </ActionButton>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {totalPages > 1 ? (
          <nav aria-label="Paginación" className="flex items-center justify-between text-sm">
            {page > 1 ? <Link href={pageHref(page - 1)}>← Anterior</Link> : <span />}
            <span>
              Página {page} de {totalPages}
            </span>
            {page < totalPages ? <Link href={pageHref(page + 1)}>Siguiente →</Link> : <span />}
          </nav>
        ) : null}
      </div>
    </AppShell>
  );
}
