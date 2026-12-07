import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductForm } from "@/modules/catalog/presentation/admin/product-form";
import { PageSkeleton } from "../../../_components/page-skeleton";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { createProductAction } from "./actions";
import { BackLink } from "@/shared/ui/components/back-link";
import { PageHeader } from "@/shared/ui/components/page-header";
import { helpFor } from "../../../_components/page-help";

export const metadata: Metadata = { title: "Nuevo producto" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="form" />}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  const session = await requireAdminPage();
  return (
    <AppShell session={session}>
      <div className="grid max-w-2xl gap-6">
        <BackLink href="/admin/productos">Volver a productos</BackLink>
        <PageHeader title="Nuevo producto" {...helpFor("/admin/productos/nuevo")} />
        <ProductForm action={createProductAction} submitLabel="Crear producto" />
      </div>
    </AppShell>
  );
}
