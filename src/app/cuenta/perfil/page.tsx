import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerStatusBadge } from "@/modules/customers/presentation/customer-status-badge";
import { BUSINESS_TYPE_LABELS } from "@/modules/customers/presentation/labels";
import { ProfileForm } from "@/modules/customers/presentation/profile-form";
import { getContainer } from "@/server/container";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { AppShell, CUSTOMER_NAV } from "../../_components/app-shell";
import { requireCustomerPage } from "../../_components/guards";
import { updateProfileAction } from "./actions";

export const metadata: Metadata = { title: "Mi perfil" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const session = await requireCustomerPage();
  const result = await getContainer().customers.getMyProfile(session);
  if (!result.ok) throw new Error("Customer profile unavailable");
  const profile = result.value;
  const editable = profile.status === "PENDING_APPROVAL" || profile.status === "ACTIVE";
  const billing = profile.billingAddress;

  return (
    <AppShell session={session} nav={CUSTOMER_NAV}>
      <div className="grid gap-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Mi perfil</h1>
          <CustomerStatusBadge status={profile.status} />
        </div>

        <section aria-labelledby="business-data" className="grid gap-2 rounded-lg border p-4 text-sm">
          <h2 id="business-data" className="font-medium">
            Datos del negocio
          </h2>
          <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
            <dt className="text-muted-foreground">Negocio</dt>
            <dd>{profile.businessName}</dd>
            <dt className="text-muted-foreground">CIF/NIF/NIE</dt>
            <dd>{profile.taxId}</dd>
            <dt className="text-muted-foreground">Tipo</dt>
            <dd>{BUSINESS_TYPE_LABELS[profile.businessType]}</dd>
            <dt className="text-muted-foreground">Correo</dt>
            <dd>{profile.email}</dd>
            <dt className="text-muted-foreground">Facturación</dt>
            <dd>
              {billing.line}, {billing.postalCode} {billing.city} ({billing.province})
            </dd>
          </dl>
          <p className="text-muted-foreground text-xs">Para cambiar estos datos, ponte en contacto con nosotros.</p>
        </section>

        {editable ? (
          <section aria-labelledby="editable-data" className="grid gap-4">
            <h2 id="editable-data" className="font-medium">
              Contacto y entrega
            </h2>
            <ProfileForm action={updateProfileAction} profile={profile} />
          </section>
        ) : (
          <p className="text-muted-foreground text-sm">Tu perfil no se puede modificar en el estado actual de la cuenta.</p>
        )}
      </div>
    </AppShell>
  );
}
