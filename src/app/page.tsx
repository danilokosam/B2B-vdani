import { ClipboardList, ShoppingCart, Truck } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/shared/ui/components/button";
import { PAGE_HELP } from "./_components/page-help";
import { ThemeToggle } from "./_components/theme-toggle";

/** How ordering works, in three steps, for a business visiting the portal for the first time. */
const STEPS = [
  { icon: ClipboardList, title: "Solicita tu cuenta", text: "Envíanos los datos de tu negocio. La revisamos y te asignamos tus precios." },
  { icon: ShoppingCart, title: "Haz tu pedido", text: "Elige productos y cantidades en el catálogo y el día de entrega que te venga bien." },
  { icon: Truck, title: "Te lo llevamos", text: "Sigue el estado de cada pedido y repite los habituales con un clic." },
] as const;

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      <section className="bg-brand text-brand-foreground relative">
        <div className="absolute top-3 right-3">
          <ThemeToggle />
        </div>
        <div className="mx-auto grid w-full max-w-5xl gap-6 px-6 py-12 sm:py-20">
          <div className="grid max-w-2xl gap-3">
            <span aria-hidden className="bg-brand-accent text-brand grid size-12 place-items-center rounded-full text-lg font-extrabold">
              PM
            </span>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Portal mayorista</h1>
            <p className="text-brand-accent text-xl font-semibold sm:text-2xl">Pedidos mayoristas, sin llamadas ni papeles.</p>
            <p className="text-brand-foreground/80 text-lg">{PAGE_HELP["/"].summary}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {/* Amber on the dark band: the primary colour would not stand out from it. */}
            <Link href="/acceso" className={buttonVariants({ size: "lg", className: "bg-brand-accent text-brand hover:bg-brand-accent/85 px-5" })}>
              Acceder
            </Link>
            <Link
              href="/registro"
              className={buttonVariants({ variant: "secondary", size: "lg", className: "px-5" })}
            >
              Solicitar cuenta
            </Link>
          </div>
        </div>
      </section>
      <section aria-labelledby="how" className="mx-auto grid w-full max-w-5xl gap-6 px-6 py-12">
        <h2 id="how" className="text-xl font-bold">
          Cómo funciona
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="bg-card grid gap-2 rounded-xl border p-5">
              <span aria-hidden className="bg-accent text-accent-foreground grid size-10 place-items-center rounded-lg">
                <Icon className="size-5" />
              </span>
              <h3 className="font-semibold">
                {index + 1}. {title}
              </h3>
              <p className="text-muted-foreground text-sm">{text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
