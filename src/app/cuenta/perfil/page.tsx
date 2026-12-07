import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerStatusBadge } from "@/modules/customers/presentation/customer-status-badge";
import { BUSINESS_TYPE_LABELS } from "@/modules/customers/presentation/labels";
import { ProfileForm } from "@/modules/customers/presentation/profile-form";
import { getContainer } from "@/server/container";
import { PageSkeleton } from "../../_components/page-skeleton";
import { AppShell } from "../../_components/app-shell";
import { requireCustomerPage } from "../../_components/guards";
import { updateProfileAction } from "./actions";
import { PageHeader, SectionHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../_components/page-help";

export const metadata: Metadata = { title: "Mi perfil" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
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
    <AppShell session={session}>
      <div className="grid gap-6">
        <PageHeader title="Mi perfil" {...helpFor("/cuenta/perfil")} meta={<CustomerStatusBadge status={profile.status} />} />

        <section aria-labelledby="business-data" className="grid gap-2 rounded-lg border p-4 text-sm">
          <SectionHeader id="business-data" title="Datos del negocio" description="Para cambiar estos datos, contacta con nosotros." />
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
            <SectionHeader id="editable-data" title="Contacto y entrega" description="Puedes actualizar la persona de contacto y el teléfono." />
            <ProfileForm action={updateProfileAction} profile={profile} />
          </section>
        ) : (
          <p className="text-muted-foreground text-sm">Tu perfil no se puede modificar en el estado actual de la cuenta.</p>
        )}
      </div>
    </AppShell>
  );
}
