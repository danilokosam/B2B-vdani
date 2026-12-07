import type { Tour } from "@/shared/ui/lib/tour";

/**
 * Guided tours, keyed by route like PAGE_HELP (ADR-0029). Each step points at
 * elements marked `data-tour="<name>"` on that page. Plain text only (no
 * `<`, `>` or `&`): the tour library renders it as HTML.
 */
export const PAGE_TOURS: Readonly<Record<string, Tour>> = {
  "/admin/productos": {
    id: "admin-productos",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Productos",
        description:
          "Aquí está tu catálogo: lo que tus clientes ven y pueden pedir. En un minuto te enseño qué es cada cosa. Puedes salir cuando quieras con Esc.",
      },
      {
        targets: ["new-product"],
        title: "Nuevo producto",
        description: "Crea un producto con su nombre, su SKU y su IVA. Después le añades sus formatos de venta y sus fotos.",
      },
      {
        targets: ["search"],
        title: "Buscar",
        description: "Escribe parte del nombre o del SKU y pulsa «Filtrar».",
      },
      {
        targets: ["show"],
        title: "Activos o archivados",
        description:
          "Archivar un producto lo quita del catálogo de los clientes sin borrar los pedidos en los que aparece. Aquí puedes ver los archivados y restaurarlos.",
      },
      {
        targets: ["col-sku", "product-card"],
        title: "SKU",
        description:
          "La referencia interna del producto, por ejemplo ARE-CHO. No se repite entre productos y aparece en la lista de preparación y en los albaranes.",
      },
      {
        targets: ["col-formats", "product-card"],
        title: "Formatos",
        description:
          "Las formas en que se vende el producto: paquete de 5, caja de 12, por kilo… Cada formato tiene su unidad, su cantidad mínima y de cuánto en cuánto se pide. Su precio se pone en cada tarifa.",
      },
      {
        targets: ["col-vat", "product-card"],
        title: "IVA",
        description: "El tipo de IVA del producto: 0, 4, 10 o 21 %. Los precios se guardan sin IVA; el IVA se suma en el pedido.",
      },
      {
        targets: ["col-status", "product-card"],
        title: "Estado",
        description:
          "«Disponible»: se puede pedir. «No disponible»: el cliente lo ve marcado, pero no puede pedirlo. «Archivado»: ya no aparece en el catálogo.",
      },
      {
        targets: ["first-product", "product-card"],
        title: "Abre un producto",
        description: "Pulsa cualquier fila para editar el producto: sus datos, sus formatos y sus fotos.",
      },
    ],
  },
};

export function tourFor(route: string): Tour | undefined {
  return PAGE_TOURS[route];
}
