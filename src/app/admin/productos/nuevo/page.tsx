import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductForm } from "@/modules/catalog/presentation/admin/product-form";
import { PageSkeleton } from "@/shared/ui/components/page-skeleton";
import { AppShell } from "../../../_components/app-shell";
import { requireAdminPage } from "../../../_components/guards";
import { createProductAction } from "./actions";

export const metadata: Metadata = { title: "Nuevo producto" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  const session = await requireAdminPage();
  return (
    <AppShell session={session}>
      <div className="grid max-w-2xl gap-6">
        <Link href="/admin/productos" className="text-muted-foreground text-sm underline-offset-4 hover:underline">
          ← Volver a productos
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Nuevo producto</h1>
        <p className="text-muted-foreground text-sm">Después podrás añadir sus formatos de venta, fotos y precios.</p>
        <ProductForm action={createProductAction} submitLabel="Crear producto" />
      </div>
    </AppShell>
  );
}
