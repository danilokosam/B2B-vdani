import {
  ArrowRight,
  BellRing,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  Croissant,
  FileText,
  PackageCheck,
  Repeat,
  Route,
  ShoppingCart,
  Store,
  Tags,
  Truck,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { buttonVariants } from "@/shared/ui/components/button";
import { cn } from "@/shared/ui/lib/utils";
import { BrandMark } from "./_components/brand";
import { LandingOrderCard } from "./_components/landing/order-card";
import { ThemeToggle } from "./_components/theme-toggle";

interface Item {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly text: string;
}

const AUDIENCE: readonly Item[] = [
  { icon: UtensilsCrossed, title: "Restaurantes", text: "Pide para tu carta de la semana sin llamar ni mandar fotos de una libreta." },
  { icon: Croissant, title: "Panaderías", text: "Repite el pedido de siempre en un momento y ajusta solo lo que cambia." },
  { icon: Store, title: "Tiendas", text: "Repón el producto artesano de tu mostrador con tus precios de siempre." },
  { icon: Truck, title: "Distribuidores", text: "Pedidos grandes por formato, caja o kilo, con su albarán en cada entrega." },
];

/** How ordering works, in three steps, for a business visiting the portal for the first time. */
const STEPS: readonly Item[] = [
  { icon: ClipboardList, title: "Solicita tu cuenta", text: "Envíanos los datos de tu negocio. La revisamos y te asignamos tus precios." },
  { icon: ShoppingCart, title: "Haz tu pedido", text: "Elige productos y cantidades en el catálogo y el día de entrega que te venga bien." },
  { icon: Truck, title: "Te lo llevamos", text: "Sigue el estado de cada pedido y repite los habituales con un clic." },
];

/** Only what the portal really does (ADR-0032): no payments, no invoices. */
const FEATURES: readonly Item[] = [
  { icon: Tags, title: "Tus precios, siempre a la vista", text: "El catálogo te muestra tu tarifa, sin IVA y con el IVA aparte. Sin sorpresas al recibir." },
  { icon: CalendarCheck, title: "Día de entrega claro", text: "Eliges el día entre los de reparto y ves la hora límite para pedir y el pedido mínimo." },
  { icon: Repeat, title: "Repite en un clic", text: "Tu pedido habitual vuelve al carrito con los precios de hoy; solo cambias lo que haga falta." },
  { icon: ClipboardCheck, title: "Sabes en qué punto está", text: "Pendiente, confirmado, en preparación, en reparto, entregado: cada paso queda registrado." },
  { icon: BellRing, title: "Avisos por correo", text: "Te escribimos cuando recibimos tu pedido, cuando lo confirmamos y cuando sale a reparto." },
  { icon: FileText, title: "Albarán en cada entrega", text: "Lo entregado queda en su albarán, con cantidades y, si aplica, el peso real." },
];

const BEHIND: readonly Item[] = [
  { icon: PackageCheck, title: "Hoja de preparación", text: "Cada mañana sabemos cuánto preparar de cada producto, sumando todos los pedidos del día." },
  { icon: Route, title: "Rutas de reparto", text: "Los pedidos salen agrupados por ruta, en orden, para llegar a tiempo." },
  { icon: FileText, title: "Albaranes al momento", text: "Cada entrega lleva su documento, listo para imprimir o enviar." },
];

const reveal = (index: number): CSSProperties => ({ "--landing-delay": `${index * 0.08}s` }) as CSSProperties;

function SectionTitle({ id, eyebrow, title, intro }: { readonly id: string; readonly eyebrow: string; readonly title: string; readonly intro: string }) {
  return (
    <div className="landing-reveal mx-auto grid max-w-2xl gap-3 text-center" data-animated>
      <span className="text-primary text-sm font-semibold tracking-wide uppercase">{eyebrow}</span>
      <h2 id={id} className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      <p className="text-muted-foreground text-lg text-pretty">{intro}</p>
    </div>
  );
}

function IconBadge({ icon: Icon, className }: { readonly icon: LucideIcon; readonly className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-xl", className)}>
      <Icon className="size-6" />
    </span>
  );
}

function Band({ children, className, labelledBy }: { readonly children: ReactNode; readonly className?: string; readonly labelledBy: string }) {
  return (
    <section aria-labelledby={labelledBy} className={cn("px-6 py-16 sm:py-24", className)}>
      <div className="mx-auto grid w-full max-w-6xl gap-12">{children}</div>
    </section>
  );
}

/**
 * The public landing page (ADR-0032): what the portal is, for whom, how it
 * works and what happens behind it. Server-rendered; every animation is CSS
 * and stops under reduced motion.
 */
export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col overflow-x-clip">
      {/* Hero */}
      <section aria-labelledby="hero" className="bg-brand text-brand-foreground relative isolate overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <span className="landing-blob bg-primary/45 absolute -top-32 -left-24 size-96 rounded-full blur-3xl" data-animated />
          <span className="landing-blob landing-blob-slow bg-brand-accent/25 absolute top-1/3 -right-24 size-[28rem] rounded-full blur-3xl" data-animated />
          <span className="landing-grid absolute inset-0 opacity-[0.07]" />
        </div>

        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-6 py-5">
          <BrandMark href="/" />
          <nav aria-label="Cuenta" className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link href="/acceso" className="text-brand-foreground/90 hover:text-brand-accent rounded-md px-2 py-1 text-sm font-semibold transition-colors">
              Acceder
            </Link>
            <Link
              href="/registro"
              className={buttonVariants({ size: "sm", className: "bg-brand-accent text-brand hover:bg-brand-accent/85 hidden sm:inline-flex" })}
            >
              Solicitar cuenta
            </Link>
          </nav>
        </header>

        <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-6 pt-8 pb-20 sm:pt-12 lg:grid-cols-[1.1fr_1fr] lg:pb-28">
          <div className="grid gap-6">
            <span className="landing-rise border-brand-foreground/20 bg-brand-foreground/5 text-brand-accent w-fit rounded-full border px-3 py-1 text-sm font-semibold" data-animated>
              Portal de pedidos mayoristas
            </span>
            <h1 id="hero" className="landing-rise text-4xl font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl" style={reveal(1)} data-animated>
              Del obrador a tu negocio, <span className="text-brand-accent">sin llamadas ni papeles</span>
            </h1>
            <p className="landing-rise text-brand-foreground/80 max-w-xl text-lg text-pretty sm:text-xl" style={reveal(2)} data-animated>
              Producto artesano para restaurantes, panaderías, tiendas y distribuidores. Pide a cualquier hora con tus precios, elige el día de entrega y
              sigue cada pedido hasta que llega a tu puerta.
            </p>
            <div className="landing-rise flex flex-wrap gap-3" style={reveal(3)} data-animated>
              {/* Amber on the dark band: the primary colour would not stand out from it. */}
              <Link href="/registro" className={buttonVariants({ size: "lg", className: "landing-shine bg-brand-accent text-brand hover:bg-brand-accent/85 group relative overflow-hidden px-6" })}>
                Solicitar cuenta
                <ArrowRight aria-hidden className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/acceso" className={buttonVariants({ variant: "secondary", size: "lg", className: "px-6" })}>
                Ya tengo cuenta
              </Link>
            </div>
            <ul className="landing-rise text-brand-foreground/75 flex flex-wrap gap-x-5 gap-y-2 text-sm" style={reveal(4)} data-animated>
              {["Tus precios de tarifa", "Tú eliges el día de entrega", "Repite pedidos en un clic"].map((text) => (
                <li key={text} className="flex items-center gap-1.5">
                  <span aria-hidden className="bg-brand-accent size-1.5 rounded-full" />
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <LandingOrderCard />
        </div>

        {/* A soft wave into the page colour. */}
        <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="text-background absolute inset-x-0 -bottom-px h-10 w-full sm:h-16">
          <path fill="currentColor" d="M0 80V40c240-40 480-40 720 0s480 40 720 0v40Z" />
        </svg>
      </section>

      {/* Who it is for */}
      <Band labelledBy="audience">
        <SectionTitle
          id="audience"
          eyebrow="Para negocios de hostelería y alimentación"
          title="Para quién es"
          intro="Si compras producto artesano al por mayor para tu negocio, este portal es tu canal de pedidos: rápido, claro y siempre abierto."
        />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIENCE.map((item, index) => (
            <li
              key={item.title}
              className="landing-reveal bg-card hover:border-primary/40 group grid content-start gap-3 rounded-2xl border p-6 shadow-xs transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:shadow-lg"
              style={reveal(index)}
              data-animated
            >
              <IconBadge icon={item.icon} className="bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors" />
              <h3 className="text-lg font-bold">{item.title}</h3>
              <p className="text-muted-foreground text-sm">{item.text}</p>
            </li>
          ))}
        </ul>
      </Band>

      {/* How it works */}
      <Band labelledBy="how" className="bg-muted/40 border-y">
        <SectionTitle id="how" eyebrow="Tres pasos" title="Cómo funciona" intro="Empezar es sencillo: solo necesitas que aprobemos tu cuenta." />
        <ol className="relative grid gap-6 md:grid-cols-3">
          {/* The thread that joins the steps on wide screens. */}
          <span aria-hidden className="landing-thread from-primary/0 via-primary/50 to-primary/0 absolute top-9 right-[16%] left-[16%] hidden h-0.5 bg-linear-to-r md:block" data-animated />
          {STEPS.map((item, index) => (
            <li key={item.title} className="landing-reveal relative grid justify-items-center gap-3 text-center" style={reveal(index)} data-animated>
              <span className="bg-primary text-primary-foreground ring-background relative grid size-18 place-items-center rounded-full shadow-lg ring-8">
                <item.icon aria-hidden className="size-7" />
                <span className="bg-brand-accent text-brand absolute -top-1 -right-1 grid size-7 place-items-center rounded-full text-sm font-extrabold">{index + 1}</span>
              </span>
              <h3 className="text-lg font-bold">{item.title}</h3>
              <p className="text-muted-foreground max-w-xs text-sm">{item.text}</p>
            </li>
          ))}
        </ol>
      </Band>

      {/* Features */}
      <Band labelledBy="features">
        <SectionTitle
          id="features"
          eyebrow="Lo que puedes hacer"
          title="Todo lo que necesitas para pedir"
          intro="Pensado para quien hace los pedidos entre servicio y servicio: pocas pantallas, todo claro y en español."
        />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((item, index) => (
            <li
              key={item.title}
              className="landing-reveal bg-card group flex gap-4 rounded-2xl border p-6 shadow-xs transition-shadow duration-300 hover:shadow-lg"
              style={reveal(index % 3)}
              data-animated
            >
              <IconBadge icon={item.icon} className="bg-brand-accent/20 text-brand dark:text-brand-accent transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" />
              <div className="grid content-start gap-1">
                <h3 className="font-bold">{item.title}</h3>
                <p className="text-muted-foreground text-sm">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Band>

      {/* Behind the scenes */}
      <Band labelledBy="behind" className="bg-brand text-brand-foreground">
        <div className="landing-reveal mx-auto grid max-w-2xl gap-3 text-center" data-animated>
          <span className="text-brand-accent text-sm font-semibold tracking-wide uppercase">Nuestro compromiso</span>
          <h2 id="behind" className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            Y detrás, un obrador organizado
          </h2>
          <p className="text-brand-foreground/75 text-lg text-pretty">
            Tu pedido entra directo en nuestro día de trabajo. Así llega completo, en su día y con su albarán.
          </p>
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          {BEHIND.map((item, index) => (
            <li key={item.title} className="landing-reveal border-brand-foreground/15 bg-brand-foreground/5 grid gap-3 rounded-2xl border p-6 backdrop-blur" style={reveal(index)} data-animated>
              <IconBadge icon={item.icon} className="bg-brand-accent text-brand" />
              <h3 className="text-lg font-bold">{item.title}</h3>
              <p className="text-brand-foreground/75 text-sm">{item.text}</p>
            </li>
          ))}
        </ul>
      </Band>

      {/* Closing call to action */}
      <section aria-labelledby="start" className="px-6 py-16 sm:py-24">
        <div className="landing-reveal from-primary to-primary/80 text-primary-foreground relative mx-auto grid w-full max-w-4xl justify-items-center gap-5 overflow-hidden rounded-3xl bg-linear-to-br px-6 py-14 text-center shadow-xl" data-animated>
          <span aria-hidden className="landing-blob bg-brand-accent/30 absolute -top-16 -right-16 size-64 rounded-full blur-3xl" data-animated />
          <h2 id="start" className="relative text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
            ¿Tienes un restaurante, una panadería o una tienda?
          </h2>
          <p className="relative max-w-xl text-lg opacity-90">Solicita tu cuenta en unos minutos. La revisamos, te asignamos tus precios y ya puedes hacer tu primer pedido.</p>
          <div className="relative flex flex-wrap justify-center gap-3">
            <Link href="/registro" className={buttonVariants({ size: "lg", className: "bg-brand-accent text-brand hover:bg-brand-accent/85 px-6" })}>
              Solicitar cuenta
              <ArrowRight aria-hidden />
            </Link>
            <Link
              href="/acceso"
              className={buttonVariants({ variant: "outline", size: "lg", className: "text-primary-foreground border-primary-foreground/40 hover:bg-primary-foreground/10 bg-transparent px-6" })}
            >
              Ya tengo cuenta
            </Link>
          </div>
        </div>
      </section>

      <footer className="text-muted-foreground border-t px-6 py-8 text-sm">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4">
          <BrandMark href="/" tone="dark" />
          <p>Haz tus pedidos a cualquier hora; el reparto sigue nuestros días de entrega.</p>
        </div>
      </footer>
    </main>
  );
}
