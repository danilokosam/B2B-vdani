import Link from "next/link";
import { buttonVariants } from "@/shared/ui/components/button";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Portal mayorista</h1>
      <p className="text-muted-foreground text-lg">
        Pedidos mayoristas para restaurantes, panaderías, tiendas y distribuidores.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/acceso" className={buttonVariants()}>
          Acceder
        </Link>
        <Link href="/registro" className={buttonVariants({ variant: "outline" })}>
          Solicitar cuenta
        </Link>
      </div>
    </main>
  );
}
