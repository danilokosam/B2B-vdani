import type { Tour } from "@/shared/ui/lib/tour";
import type { Manual } from "@/shared/ui/lib/manual";
import { manualFor } from "./page-manuals";
import { tourFor } from "./page-tours";

/**
 * Short, plain-language help for every screen, keyed by route. Shown under
 * each page title and in its "?" button. Keep it brief: the detail belongs
 * in the page manuals (page-manuals.ts, ADR-0034).
 */
export interface PageHelp {
  /** Name of the screen in the menu and in the manual. */
  readonly name: string;
  /** One sentence: what this screen is for. */
  readonly summary: string;
  /** Up to four short "what can I do here" points. */
  readonly tips: readonly string[];
}

export const PAGE_HELP = {
  "/": {
    name: "Inicio",
    summary: "Portal de pedidos mayoristas para restaurantes, panaderías, tiendas y distribuidores.",
    tips: ["Si ya tienes cuenta, pulsa «Acceder».", "Si eres un negocio nuevo, pulsa «Solicitar cuenta» y la revisaremos."],
  },
  "/acceso": {
    name: "Acceder",
    summary: "Entra con el correo y la contraseña de tu cuenta.",
    tips: ["Si aún no tienes cuenta, solicítala desde «Solicitar cuenta»."],
  },
  "/registro": {
    name: "Solicitar cuenta",
    summary: "Envía los datos de tu negocio para pedir acceso al portal.",
    tips: [
      "Revisaremos la solicitud y te asignaremos tus precios.",
      "Hasta que la aprobemos no podrás ver el catálogo ni hacer pedidos.",
    ],
  },
  "/registro/enviada": {
    name: "Solicitud enviada",
    summary: "Hemos recibido tu solicitud; la revisaremos lo antes posible.",
    tips: ["Puedes entrar con tu correo y contraseña para ver en qué estado está."],
  },
  "/cuenta": {
    name: "Mi cuenta",
    summary: "Tu punto de partida: el estado de tu cuenta y accesos directos a todo lo que puedes hacer.",
    tips: ["Cuando tu cuenta esté activa, empieza por el catálogo para preparar un pedido."],
  },
  "/cuenta/perfil": {
    name: "Mi perfil",
    summary: "Los datos de tu negocio y tus direcciones de entrega.",
    tips: [
      "Puedes cambiar la persona de contacto y el teléfono.",
      "Para cambiar el nombre fiscal o el CIF/NIF, contacta con nosotros.",
    ],
  },
  "/catalogo": {
    name: "Catálogo",
    summary: "Todos los productos disponibles con tus precios.",
    tips: [
      "Busca por nombre o referencia.",
      "Escribe la cantidad de cada formato y pulsa «Añadir» para llevarlo al carrito.",
      "El precio es por unidad del formato (paquete, caja, kilo…).",
    ],
  },
  "/catalogo/[id]": {
    name: "Ficha de producto",
    summary: "Fotos, descripción, formatos y precios de un producto.",
    tips: ["Añade al carrito la cantidad que necesites de cada formato."],
  },
  "/carrito": {
    name: "Carrito",
    summary: "Revisa lo que vas a pedir, elige el día de entrega y confirma el pedido.",
    tips: [
      "Puedes cambiar cantidades o quitar productos antes de confirmar.",
      "Solo se ofrecen los días en los que hacemos reparto.",
      "Los precios se calculan de nuevo al confirmar, con tu tarifa actual.",
    ],
  },
  "/pedidos": {
    name: "Mis pedidos",
    summary: "Todos tus pedidos, del más reciente al más antiguo, con su estado.",
    tips: ["Abre un pedido para ver el detalle, repetirlo o cancelarlo mientras esté pendiente."],
  },
  "/pedidos/[id]": {
    name: "Detalle del pedido",
    summary: "Lo que pediste, los importes, la entrega y cómo ha ido cambiando el estado.",
    tips: [
      "«Repetir pedido» copia los productos al carrito con los precios de hoy.",
      "Puedes cancelarlo solo mientras esté «Pendiente».",
    ],
  },
  "/admin/inicio": {
    name: "Inicio",
    summary: "Lo más urgente de hoy de un vistazo y un resumen de cada sección de la administración.",
    tips: ["El día a día suele seguir este orden: Pedidos → Preparación → Reparto → Albaranes."],
  },
  "/admin/pedidos": {
    name: "Pedidos",
    summary: "Todos los pedidos de los clientes, para revisarlos y avanzarlos de estado.",
    tips: [
      "Filtra por número o cliente, estado, fecha de entrega o ruta.",
      "Abre un pedido para cambiar su estado o crear su albarán.",
    ],
  },
  "/admin/pedidos/[id]": {
    name: "Detalle del pedido",
    summary: "El pedido tal y como lo hizo el cliente, su estado y sus albaranes.",
    tips: [
      "Cambia el estado a medida que avanza: confirmado, en preparación, en reparto, entregado.",
      "Cuando esté en preparación podrás crear el albarán.",
      "El pedido nunca se modifica: lo entregado se anota en el albarán.",
    ],
  },
  "/admin/preparacion": {
    name: "Preparación",
    summary: "Cuánto hay que preparar de cada producto para un día de entrega.",
    tips: [
      "Suma los pedidos confirmados, en preparación y listos para reparto.",
      "Marca «Incluir pedidos pendientes de confirmar» para contar también los que aún no has confirmado.",
      "«Descargar CSV» abre la hoja en Excel o similar.",
    ],
  },
  "/admin/reparto": {
    name: "Hoja de reparto",
    summary: "Los pedidos de un día de entrega agrupados por ruta.",
    tips: ["Los clientes sin ruta aparecen al final. Asigna la ruta desde la ficha del cliente."],
  },
  "/admin/albaranes/[id]": {
    name: "Albarán",
    summary: "El documento de entrega de un pedido: lo que realmente se entregó.",
    tips: [
      "En borrador: anota la cantidad entregada y, si aplica, el peso real; después emítelo.",
      "Un albarán emitido no se puede modificar; si hay un error, anúlalo y crea otro.",
      "«Ver PDF» abre el documento para imprimir o enviar.",
    ],
  },
  "/admin/clientes": {
    name: "Clientes",
    summary: "Los negocios registrados y las solicitudes pendientes de aprobar.",
    tips: ["Filtra por estado para ver primero las solicitudes pendientes.", "Abre un cliente para aprobarlo, editarlo o asignarle ruta."],
  },
  "/admin/clientes/[id]": {
    name: "Ficha del cliente",
    summary: "Los datos de un cliente, su tarifa, su ruta y sus pedidos.",
    tips: [
      "Aprueba una solicitud eligiendo la tarifa de precios del cliente.",
      "Puedes desactivar un cliente: no podrá hacer pedidos, pero se conserva su historial.",
    ],
  },
  "/admin/productos": {
    name: "Productos",
    summary: "El catálogo: productos, sus formatos de venta y sus fotos.",
    tips: [
      "Un producto se vende en uno o varios formatos (paquete, caja, kilo…).",
      "Los productos archivados dejan de verse en el catálogo.",
      "Pulsa «Ver recorrido» para un paseo por la pantalla, y la i junto a cada columna para saber qué significa.",
    ],
  },
  "/admin/productos/nuevo": {
    name: "Nuevo producto",
    summary: "Da de alta un producto; después podrás añadir sus formatos y fotos.",
    tips: ["La referencia (SKU) es el código interno del producto y no se repite."],
  },
  "/admin/productos/[id]": {
    name: "Ficha del producto",
    summary: "Datos, formatos de venta y fotos de un producto.",
    tips: [
      "Cada formato define cómo se pide: unidad, cantidad mínima y de cuánto en cuánto.",
      "El peso nominal (opcional) indica cuánto pesa aproximadamente cada paquete o caja.",
      "Los precios se ponen en «Tarifas».",
    ],
  },
  "/admin/tarifas": {
    name: "Tarifas",
    summary: "Las listas de precios. Cada cliente tiene asignada una.",
    tips: ["Crea tarifas distintas si unos clientes pagan precios diferentes a otros."],
  },
  "/admin/tarifas/[id]": {
    name: "Precios de la tarifa",
    summary: "El precio sin IVA de cada formato para los clientes de esta tarifa.",
    tips: ["Deja un precio vacío para que ese formato no se ofrezca a estos clientes.", "Los pedidos ya hechos conservan su precio."],
  },
  "/admin/rutas": {
    name: "Rutas de reparto",
    summary: "Las rutas en las que agrupas a los clientes para repartir.",
    tips: ["Asigna cada cliente a su ruta desde su ficha.", "Desactiva una ruta en lugar de borrarla."],
  },
  "/admin/ajustes": {
    name: "Ajustes",
    summary: "Los datos de tu empresa para los albaranes y las reglas de entrega de los pedidos.",
    tips: [
      "Sin razón social, CIF/NIF y dirección fiscal no se pueden emitir albaranes.",
      "Las reglas de reparto deciden qué días puede elegir el cliente para recibir su pedido.",
      "Al correo de la empresa llegan los avisos de pedidos y solicitudes nuevas.",
    ],
  },
  "/admin/estadisticas": {
    name: "Estadísticas",
    summary: "Cuánto te piden, qué productos salen más y qué clientes compran, semana a semana.",
    tips: [
      "Importes sin IVA de los pedidos no cancelados, en la semana de su fecha de entrega.",
      "Es lo pedido, no lo facturado: lo entregado de verdad queda en el albarán.",
      "Lo ya pedido para semanas futuras se muestra aparte y no se suma al resto.",
      "«Clientes a los que llamar» son los que llevan 30 días o más sin pedir.",
    ],
  },
  "/admin/correos": {
    name: "Correos",
    summary: "Los correos que el portal envía a los clientes y a la oficina, y si llegaron a salir.",
    tips: [
      "Si un correo falla, pulsa «Reintentar».",
      "«No enviado» significa que el envío no está configurado o que falta el correo de la empresa en Ajustes.",
    ],
  },
} as const satisfies Readonly<Record<string, PageHelp>>;

export type HelpRoute = keyof typeof PAGE_HELP;

/** Props for <PageHeader> from the help of a route. */
/** Everything PageHeader needs to explain a screen: summary, tips and its guided tour (ADR-0029). */
export function helpFor(route: HelpRoute): { summary: string; tips: readonly string[]; helpTopic: string; tour: Tour | undefined; manual: Manual | undefined } {
  const help: PageHelp = PAGE_HELP[route];
  return { summary: help.summary, tips: help.tips, helpTopic: help.name, tour: tourFor(route), manual: manualFor(route) };
}
