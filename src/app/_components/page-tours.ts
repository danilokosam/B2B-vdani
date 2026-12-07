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
  "/cuenta": {
    id: "cliente-cuenta",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Mi cuenta",
        description:
          "Tu punto de partida. Arriba ves el estado de tu cuenta: pendiente de aprobar, activa o desactivada. Hasta que esté activa no puedes ver el catálogo ni pedir.",
      },
      {
        targets: ["shortcuts"],
        title: "Accesos directos",
        description:
          "Desde aquí vas al catálogo, al carrito, a tus pedidos y a tu perfil. También los tienes siempre en el menú.",
      },
    ],
  },
  "/cuenta/perfil": {
    id: "cliente-perfil",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Mi perfil",
        description:
          "Los datos de tu negocio, tal como los tenemos.",
      },
      {
        targets: ["section:business-data"],
        title: "Datos del negocio",
        description:
          "Nombre, CIF/NIF, tipo de negocio, correo y dirección de facturación. Para cambiarlos, ponte en contacto con nosotros.",
      },
      {
        targets: ["section:editable-data"],
        title: "Contacto y entrega",
        description:
          "Aquí sí puedes cambiar la persona de contacto y el teléfono, y revisar tus direcciones de entrega.",
      },
    ],
  },
  "/catalogo": {
    id: "cliente-catalogo",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Catálogo",
        description:
          "Todos los productos que puedes pedir, con los precios de tu tarifa.",
      },
      {
        targets: ["price-note"],
        title: "Tus precios",
        description:
          "Los precios son los de tu tarifa. Aquí se indica si se muestran con IVA o sin IVA; el tipo de IVA aparece en cada producto.",
      },
      {
        targets: ["filters"],
        title: "Buscar",
        description:
          "Escribe parte del nombre o de la referencia y pulsa «Buscar».",
      },
      {
        targets: ["first-item", "product-list"],
        title: "Productos y formatos",
        description:
          "Cada producto se vende en uno o varios formatos: paquete, caja, kilo… Escribe la cantidad del formato y pulsa «Añadir». Bajo cada formato ves el mínimo y de cuánto en cuánto se pide.",
      },
      {
        targets: ["cart-link"],
        title: "Ver carrito",
        description:
          "Cuando termines, abre el carrito para elegir el día de entrega y confirmar el pedido.",
      },
    ],
  },
  "/catalogo/[id]": {
    id: "cliente-ficha",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Ficha de producto",
        description:
          "La ficha del producto. Junto al nombre ves su referencia y si está disponible ahora.",
      },
      {
        targets: ["photos"],
        title: "Fotos",
        description:
          "Las fotos del producto. Desliza para ver todas.",
      },
      {
        targets: ["section:formats"],
        title: "Formatos y precios",
        description:
          "El precio de cada formato y el IVA. Escribe la cantidad y pulsa «Añadir». Si pone peso aproximado, el peso real se indica en el albarán.",
      },
    ],
  },
  "/carrito": {
    id: "cliente-carrito",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Carrito",
        description:
          "Lo que vas a pedir. Nada se envía hasta que confirmes.",
      },
      {
        targets: ["cart-lines"],
        title: "Productos",
        description:
          "Cambia la cantidad de cada producto o quítalo. Si algo ya no se puede pedir, aparece marcado en rojo.",
      },
      {
        targets: ["totals"],
        title: "Totales",
        description:
          "La base sin IVA, el IVA de cada tipo y el total. Para enviar el pedido debe llegar al pedido mínimo, sin IVA.",
      },
      {
        targets: ["section:checkout"],
        title: "Entrega y confirmación",
        description:
          "Elige el día de entrega: solo salen los días en que hay reparto. Puedes añadir una nota. Al confirmar, los precios se calculan de nuevo con tu tarifa.",
      },
    ],
  },
  "/pedidos": {
    id: "cliente-pedidos",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Mis pedidos",
        description:
          "Todos tus pedidos, del más reciente al más antiguo.",
      },
      {
        targets: ["first-item", "order-list"],
        title: "Tus pedidos",
        description:
          "Cada pedido muestra su número, la fecha de entrega, el total y su estado: pendiente, confirmado, en preparación, listo para reparto, en reparto, entregado o cancelado. Pulsa uno para ver el detalle.",
      },
    ],
  },
  "/pedidos/[id]": {
    id: "cliente-pedido",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Detalle del pedido",
        description:
          "El detalle de un pedido. Junto al número ves su estado actual.",
      },
      {
        targets: ["order-summary"],
        title: "Entrega",
        description:
          "El día de entrega, cuándo lo hiciste y la dirección a la que se entrega.",
      },
      {
        targets: ["section:items"],
        title: "Productos",
        description:
          "Lo que pediste con los precios de ese momento: aunque tu tarifa cambie, este pedido no cambia.",
      },
      {
        targets: ["section:history"],
        title: "Historial",
        description:
          "Cada cambio de estado del pedido, con su fecha.",
      },
      {
        targets: ["order-actions"],
        title: "Repetir o cancelar",
        description:
          "«Repetir pedido» copia estos productos al carrito con los precios de hoy. Solo puedes cancelar mientras esté «Pendiente».",
      },
    ],
  },
  "/admin/inicio": {
    id: "admin-inicio",
    version: 2,
    steps: [
      {
        targets: ["page-header"],
        title: "Inicio",
        description:
          "Tu pantalla de inicio. Si un correo no se pudo enviar, aparece un aviso aquí arriba.",
      },
      {
        targets: ["section:glance"],
        title: "De un vistazo",
        description:
          "Los pedidos por confirmar, los que hay que entregar hoy y cuánto te han pedido esta semana. Pulsa una cifra para ver el detalle.",
      },
      {
        targets: ["section:day"],
        title: "Tu día a día",
        description:
          "Los cuatro pasos de cada jornada, en orden: confirmar pedidos, preparar, repartir y entregar. Pulsa un paso para ir a su pantalla.",
      },
      {
        targets: ["section:sections"],
        title: "Todas las secciones",
        description:
          "El resto de la aplicación. Lo tienes también en el menú de la izquierda.",
      },
    ],
  },
  "/admin/pedidos": {
    id: "admin-pedidos",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Pedidos",
        description:
          "Todos los pedidos de los clientes.",
      },
      {
        targets: ["filters"],
        title: "Filtros",
        description:
          "Busca por cliente o número de pedido, y filtra por estado, fecha de entrega o ruta. Pulsa «Filtrar» para aplicarlos.",
      },
      {
        targets: ["first-item", "order-list"],
        title: "Lista de pedidos",
        description:
          "Cada pedido con su cliente, fecha de entrega, total y estado. Pulsa uno para verlo y avanzarlo de estado.",
      },
    ],
  },
  "/admin/pedidos/[id]": {
    id: "admin-pedido",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Detalle del pedido",
        description:
          "El detalle de un pedido. Junto al número ves su estado actual.",
      },
      {
        targets: ["order-summary"],
        title: "Cliente y entrega",
        description:
          "El cliente, el día y la dirección de entrega, su ruta y las observaciones que dejó.",
      },
      {
        targets: ["section:status"],
        title: "Cambiar estado",
        description:
          "Avanza el pedido según lo preparas y entregas. Solo salen los cambios permitidos. Para cancelar hay que escribir el motivo. El cliente ve siempre el estado actual.",
      },
      {
        targets: ["section:items"],
        title: "Productos",
        description:
          "Lo que pidió el cliente, con los precios del momento del pedido. Esto no se modifica: lo entregado se anota en el albarán.",
      },
      {
        targets: ["section:notes"],
        title: "Albaranes",
        description:
          "Crea aquí el albarán del pedido, a partir de «En preparación». Solo puede haber uno activo; uno anulado se conserva.",
      },
      {
        targets: ["section:history"],
        title: "Historial",
        description:
          "Cada cambio de estado, quién lo hizo y cuándo.",
      },
    ],
  },
  "/admin/preparacion": {
    id: "admin-preparacion",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Preparación",
        description:
          "Lo que hay que preparar para un día de entrega, sumado de todos los pedidos.",
      },
      {
        targets: ["filters"],
        title: "Día",
        description:
          "Elige la fecha de entrega. Marca la casilla si quieres sumar también los pedidos pendientes de confirmar.",
      },
      {
        targets: ["consolidation"],
        title: "Qué preparar",
        description:
          "Cada formato de producto con la cantidad total y los pedidos que lo incluyen. Solo se suman cantidades del mismo formato, nunca unidades distintas.",
      },
      {
        targets: ["csv"],
        title: "Descargar CSV",
        description:
          "Descarga la lista para abrirla en una hoja de cálculo o imprimirla.",
      },
    ],
  },
  "/admin/reparto": {
    id: "admin-reparto",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Hoja de reparto",
        description:
          "La hoja de reparto de un día: qué se entrega, dónde y en qué ruta.",
      },
      {
        targets: ["filters"],
        title: "Día",
        description:
          "Elige la fecha de entrega y pulsa «Ver».",
      },
      {
        targets: ["route-sheet"],
        title: "Rutas",
        description:
          "Los pedidos del día agrupados por ruta, con la dirección y el estado de cada uno. Los clientes sin ruta salen aparte.",
      },
    ],
  },
  "/admin/albaranes/[id]": {
    id: "admin-albaran",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Albarán",
        description:
          "El albarán de un pedido: el documento de lo que se entrega. No es una factura.",
      },
      {
        targets: ["section:delivered"],
        title: "Lo entregado",
        description:
          "En el borrador, anota lo que realmente se entrega de cada producto y, si es de peso variable, el peso real. El pedido no cambia.",
      },
      {
        targets: ["section:issue"],
        title: "Emitir",
        description:
          "Al emitirlo recibe su número y ya no se puede cambiar. Valorado muestra el precio unitario y el IVA; sin valorar, solo cantidades y pesos.",
      },
      {
        targets: ["section:lines"],
        title: "Líneas",
        description:
          "Lo que se pidió y lo que se entregó de cada producto. Pulsa «Ver PDF» para imprimirlo o enviarlo.",
      },
      {
        targets: ["section:void"],
        title: "Corregir",
        description:
          "Si tiene un error, anúlalo indicando el motivo y crea uno nuevo desde el pedido. El anulado se conserva.",
      },
    ],
  },
  "/admin/clientes": {
    id: "admin-clientes",
    version: 2,
    steps: [
      {
        targets: ["page-header"],
        title: "Clientes",
        description:
          "Los negocios que piden en el portal y las solicitudes nuevas.",
      },
      {
        targets: ["filters"],
        title: "Filtros",
        description:
          "Busca por negocio, CIF, contacto o correo, y filtra por estado. «Limpiar filtros» vuelve a mostrar todos.",
      },
      {
        targets: ["status-legend"],
        title: "Qué significa cada estado",
        description:
          "Pendiente, activo, rechazado o desactivado: aquí tienes qué puede hacer el cliente en cada uno. Pulsa un estado para ver solo esos clientes.",
      },
      {
        targets: ["first-item", "customer-list"],
        title: "Lista de clientes",
        description:
          "Pulsa un cliente para aprobar su solicitud, asignarle una tarifa o una ruta, o corregir sus datos.",
      },
    ],
  },
  "/admin/clientes/[id]": {
    id: "admin-cliente",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Ficha del cliente",
        description:
          "La ficha de un cliente. Junto al nombre ves el estado de su cuenta.",
      },
      {
        targets: ["section:status-actions"],
        title: "Estado de la cuenta",
        description:
          "Aprueba o rechaza la solicitud, o activa y desactiva la cuenta. Al aprobar eliges su tarifa, que decide los precios que ve. Un cliente desactivado no puede pedir, pero conserva su historial.",
      },
      {
        targets: ["section:customer-route"],
        title: "Reparto",
        description:
          "La ruta en la que se entrega a este cliente. Decide en qué grupo sale en la hoja de reparto.",
      },
      {
        targets: ["section:customer-data"],
        title: "Datos del cliente",
        description:
          "Datos fiscales y de contacto. Corrígelos si el cliente te lo pide.",
      },
      {
        targets: ["section:customer-orders"],
        title: "Pedidos",
        description:
          "Los pedidos de este cliente. Pulsa uno para abrirlo.",
      },
    ],
  },
  "/admin/productos/nuevo": {
    id: "admin-producto-nuevo",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Nuevo producto",
        description:
          "Da de alta un producto. Después podrás añadirle formatos y fotos.",
      },
      {
        targets: ["sku"],
        title: "Referencia (SKU)",
        description:
          "El código interno del producto, por ejemplo CHO-ANT. No se repite y se guarda en mayúsculas.",
      },
      {
        targets: ["vat"],
        title: "IVA",
        description:
          "El tipo de IVA del producto. Los precios se ponen sin IVA en cada tarifa.",
      },
      {
        targets: ["available"],
        title: "Disponible para pedidos",
        description:
          "Desmárcalo si un producto deja de poder pedirse por un tiempo: el cliente lo verá marcado como no disponible.",
      },
    ],
  },
  "/admin/productos/[id]": {
    id: "admin-producto",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Ficha del producto",
        description:
          "La ficha de un producto. Arriba puedes archivarlo para quitarlo del catálogo, o restaurarlo.",
      },
      {
        targets: ["section:product-data"],
        title: "Datos del producto",
        description:
          "Nombre, descripción, IVA y si está disponible para pedir.",
      },
      {
        targets: ["section:formats"],
        title: "Formatos de venta",
        description:
          "Cómo se vende: paquete, caja, kilo… Cada formato tiene unidad, cantidad mínima e incremento, por ejemplo de 0,5 en 0,5 kg. Si su peso varía, pon el peso nominal: el real se anota en el albarán.",
      },
      {
        targets: ["section:images"],
        title: "Fotos",
        description:
          "Las fotos que ven los clientes en el catálogo. Añade un texto alternativo que describa cada una.",
      },
    ],
  },
  "/admin/tarifas": {
    id: "admin-tarifas",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Tarifas",
        description:
          "Las tarifas: listas de precios. Cada cliente tiene una y ve sus precios.",
      },
      {
        targets: ["price-lists"],
        title: "Lista de tarifas",
        description:
          "Cada tarifa con cuántos clientes la usan. Pulsa una para poner sus precios.",
      },
      {
        targets: ["section:new-list"],
        title: "Nueva tarifa",
        description:
          "Crea una lista de precios para un grupo de clientes, por ejemplo mayoristas o restaurantes.",
      },
    ],
  },
  "/admin/tarifas/[id]": {
    id: "admin-tarifa",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Precios de la tarifa",
        description:
          "Una tarifa y sus precios. Una tarifa con clientes asignados no se puede archivar.",
      },
      {
        targets: ["section:list-data"],
        title: "Datos de la tarifa",
        description:
          "El nombre y la descripción de la tarifa.",
      },
      {
        targets: ["section:prices"],
        title: "Precios",
        description:
          "El precio sin IVA de cada formato. Deja vacío el que no quieras ofrecer a estos clientes. Los cambios solo afectan a los pedidos nuevos.",
      },
    ],
  },
  "/admin/rutas": {
    id: "admin-rutas",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Rutas de reparto",
        description:
          "Las rutas de reparto: cómo agrupas las entregas.",
      },
      {
        targets: ["section:new-route"],
        title: "Nueva ruta",
        description:
          "Crea una ruta y después asígnala a los clientes desde su ficha.",
      },
      {
        targets: ["route-list"],
        title: "Lista de rutas",
        description:
          "Cambia el nombre o la descripción de cada ruta. La hoja de reparto agrupa los pedidos por estas rutas.",
      },
    ],
  },
  "/admin/ajustes": {
    id: "admin-ajustes",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Ajustes",
        description:
          "La configuración de tu empresa y de los pedidos.",
      },
      {
        targets: ["section:company"],
        title: "Empresa",
        description:
          "Los datos que salen en los albaranes: razón social, CIF/NIF, dirección, logotipo y texto legal. También si los precios se muestran con o sin IVA y el tipo de albarán por defecto.",
      },
      {
        targets: ["section:rules"],
        title: "Reglas de pedido",
        description:
          "Los días de reparto, la hora límite, los días de antelación, hasta cuándo se puede reservar y el pedido mínimo sin IVA. El carrito solo ofrece los días que cumplen estas reglas.",
      },
      {
        targets: ["section:blackouts"],
        title: "Días sin reparto",
        description:
          "Festivos, vacaciones u otros días en que no se entrega. No se ofrecen como fecha de entrega.",
      },
    ],
  },
  "/admin/estadisticas": {
    id: "admin-estadisticas",
    version: 2,
    steps: [
      {
        targets: ["page-header"],
        title: "Estadísticas",
        description:
          "Aquí ves cómo va el negocio: cuánto te piden, qué productos salen más y qué clientes compran. Son importes de pedidos sin IVA, no facturas.",
      },
      {
        targets: ["period"],
        title: "Periodo",
        description: "Elige cuántas semanas mirar hacia atrás: 4, 12, 26 o 52. La semana actual siempre se incluye, aunque no haya terminado.",
      },
      {
        targets: ["how"],
        title: "Cómo se calculan",
        description:
          "Lee esto si una cifra no te cuadra: sin IVA, sin cancelados, por fecha de entrega y con los precios de cada pedido. Es lo pedido, no lo entregado.",
      },
      {
        targets: ["weekly"],
        title: "Importe por semana",
        description:
          "Cada barra es una semana. La última, más clara y con borde discontinuo, es la actual: todavía puede crecer. Pasa el ratón por una barra para ver su cifra.",
      },
      {
        targets: ["upcoming"],
        title: "Lo que ya está pedido",
        description: "Pedidos que ya tienes para las próximas semanas. Van aparte para no mezclar lo que ya pasó con lo que está por venir.",
      },
      {
        targets: ["formats"],
        title: "Productos más pedidos",
        description: "Ordenados por importe. La cantidad va en la unidad de cada formato: kilos y paquetes nunca se suman entre sí.",
      },
      {
        targets: ["customers"],
        title: "Mejores clientes",
        description: "Los clientes que más te han pedido en el periodo, con su número de pedidos y su última entrega.",
      },
      {
        targets: ["inactive"],
        title: "Clientes a los que llamar",
        description: "Clientes activos que llevan 30 días o más sin pedir. Pulsa uno para abrir su ficha.",
      },
    ],
  },
  "/admin/correos": {
    id: "admin-correos",
    version: 1,
    steps: [
      {
        targets: ["page-header"],
        title: "Correos",
        description:
          "Los correos que envía la aplicación: solicitudes, cuentas aprobadas y avisos de pedidos.",
      },
      {
        targets: ["filters"],
        title: "Estado",
        description:
          "Filtra por estado: enviando, enviado o fallido.",
      },
      {
        targets: ["email-list"],
        title: "Lista de correos",
        description:
          "Cada correo con su tipo, destinatario y estado. Si uno ha fallado, pulsa «Reintentar». Un correo fallido nunca anula un pedido.",
      },
    ],
  },
};

export function tourFor(route: string): Tour | undefined {
  return PAGE_TOURS[route];
}
