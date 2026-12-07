import type { Manual, ManualImage } from "@/shared/ui/lib/manual";

/**
 * Detailed manuals for the order screens (ADR-0034). Every «name» must be
 * written exactly as the screen shows it (a test checks it against the code).
 * Screenshots: public/manuales/<manual>/, taken with scripts/manual-screenshots.ts;
 * width and height are their real size in pixels (checked by a test).
 */

const image = (src: string, width: number, height: number, alt: string, caption: string): ManualImage => ({ kind: "image", src, width, height, alt, caption });

const CUSTOMER_ORDERS: Manual = {
  id: "pedidos-cliente",
  title: "Mis pedidos",
  audience: "CUSTOMER",
  summary: "Cómo consultar tus pedidos, entender en qué estado está cada uno, repetir un pedido y cancelarlo si todavía no lo hemos confirmado.",
  sections: [
    {
      id: "para-que-sirve",
      title: "Para qué sirve esta página",
      blocks: [
        {
          kind: "text",
          text: "En «Mis pedidos» están todos los pedidos que has hecho, del más reciente al más antiguo. Desde aquí puedes ver en qué punto está cada uno, abrirlo para ver el detalle, volver a pedir lo mismo o cancelarlo mientras esté pendiente.",
        },
        {
          kind: "list",
          items: [
            "Saber si ya hemos confirmado tu pedido y cuándo sale hacia tu local.",
            "Consultar qué pediste, a qué precio y el total con IVA.",
            "Repetir un pedido habitual en un par de clics.",
            "Cancelar un pedido que ya no necesitas, antes de que lo confirmemos.",
          ],
        },
        { kind: "tip", text: "Si es tu primera vez, pulsa «Ver recorrido» en la cabecera: te enseña las partes de la pantalla en unos segundos." },
      ],
    },
    {
      id: "la-lista",
      title: "La lista de pedidos",
      blocks: [
        { kind: "text", text: "Cada tarjeta de la lista es un pedido. Pulsa en cualquier parte de la tarjeta para abrirlo." },
        image("/manuales/pedidos-cliente/lista.png", 1096, 282, "Lista de pedidos con número, estado, fechas, número de productos e importe de cada uno", "La lista de pedidos: cada tarjeta resume un pedido."),
        {
          kind: "terms",
          items: [
            { term: "Número de pedido", text: "El identificador del pedido. Indícalo si nos llamas o nos escribes por un pedido." },
            { term: "Estado", text: "La etiqueta de color junto al número. Te dice en qué punto está el pedido (mira el apartado «Los estados de un pedido»)." },
            { term: "Pedido el", text: "El día en que hiciste el pedido." },
            { term: "Entrega", text: "El día de reparto que elegiste al confirmar el pedido." },
            { term: "Productos", text: "Cuántos productos distintos tiene el pedido." },
            { term: "Importe", text: "El total del pedido, con IVA incluido, a la derecha de la tarjeta." },
          ],
        },
        { kind: "text", text: "Si tienes muchos pedidos, la lista se divide en páginas. Usa «Anteriores» para ver los más antiguos y «Más recientes» para volver." },
      ],
    },
    {
      id: "estados",
      title: "Los estados de un pedido",
      blocks: [
        { kind: "text", text: "Un pedido avanza siempre en el mismo orden. Nunca salta pasos ni vuelve atrás. Te enviamos un correo cuando lo confirmamos, cuando sale a reparto y si lo cancelamos." },
        {
          kind: "terms",
          items: [
            { term: "Pendiente", text: "Hemos recibido tu pedido pero aún no lo hemos revisado. Es el único momento en que puedes cancelarlo tú mismo." },
            { term: "Confirmado", text: "Lo hemos revisado y lo vamos a preparar para el día de entrega. Te llega un correo de confirmación." },
            { term: "En preparación", text: "Estamos preparando la mercancía." },
            { term: "Listo para reparto", text: "El pedido está preparado y espera la salida del reparto." },
            { term: "En reparto", text: "El pedido va de camino a tu dirección de entrega. Te avisamos por correo." },
            { term: "Entregado", text: "El pedido se ha entregado. Es el final del recorrido." },
            { term: "Cancelado", text: "El pedido no se va a servir. Si lo cancelamos nosotros, te enviamos un correo con el motivo." },
          ],
        },
        { kind: "tip", text: "Al hacer un pedido también te llega un correo diciendo que lo hemos recibido. Si no lo ves, revisa la carpeta de correo no deseado." },
      ],
    },
    {
      id: "detalle",
      title: "El detalle de un pedido",
      blocks: [
        { kind: "text", text: "Al abrir un pedido ves toda su información. Lo que aparece aquí es una copia fija del momento en que lo hiciste: si después cambian los precios o tus datos, este pedido no cambia." },
        image("/manuales/pedidos-cliente/detalle.png", 1096, 224, "Cabecera del pedido con su estado, la fecha de entrega, la fecha en que se hizo y la dirección de entrega", "Arriba: el estado, la entrega y la dirección."),
        {
          kind: "terms",
          items: [
            { term: "Fecha de entrega", text: "El día en que lo llevaremos." },
            { term: "Realizado", text: "Cuándo hiciste el pedido (día y hora)." },
            { term: "Dirección de entrega", text: "Dónde lo entregaremos. Es la dirección que tenía tu cuenta al hacer el pedido." },
            { term: "Observaciones", text: "Lo que escribiste al confirmar el pedido, si escribiste algo." },
          ],
        },
        image("/manuales/pedidos-cliente/productos.png", 1096, 436, "Lista de productos del pedido con cantidades, precios e IVA, y los totales debajo", "«Productos»: lo que pediste y los importes."),
        {
          kind: "text",
          text: "En «Productos» aparece cada producto con su formato, la cantidad, el precio por unidad y el tipo de IVA. Debajo están la base imponible, el IVA de cada tipo y el total. Son los precios del día en que hiciste el pedido.",
        },
        { kind: "text", text: "En «Historial» ves cada cambio de estado con su fecha y hora y, si lo hubo, el motivo." },
      ],
    },
    {
      id: "repetir",
      title: "Repetir un pedido",
      blocks: [
        { kind: "text", text: "Si sueles pedir lo mismo, no hace falta buscar los productos uno a uno: «Repetir pedido» los añade todos al carrito." },
        image("/manuales/pedidos-cliente/acciones.png", 1096, 154, "Botón Repetir pedido y, al lado, el formulario para cancelar el pedido", "Los botones del final de cada pedido."),
        {
          kind: "steps",
          items: [
            "Abre el pedido que quieres repetir desde «Mis pedidos».",
            "Baja hasta el final y pulsa «Repetir pedido».",
            "Verás un aviso con cuántos productos se han añadido al carrito.",
            "Abre el «Carrito», cambia las cantidades si lo necesitas, elige el día de entrega y confirma el pedido.",
          ],
        },
        {
          kind: "list",
          items: [
            "Los precios son los de hoy, no los del pedido antiguo.",
            "Si ya tenías esos productos en el carrito, las cantidades se suman.",
            "Los productos que ya no se pueden pedir no se añaden; el aviso te dice cuáles son.",
            "Repetir un pedido no envía nada: el pedido nuevo solo se hace cuando lo confirmas en el carrito.",
          ],
        },
      ],
    },
    {
      id: "cancelar",
      title: "Cancelar un pedido",
      blocks: [
        { kind: "text", text: "Puedes cancelar un pedido tú mismo solo mientras esté «Pendiente». En cuanto lo confirmamos, el botón desaparece porque ya hemos empezado a organizarlo." },
        {
          kind: "steps",
          items: [
            "Abre el pedido.",
            "Al final, si quieres, escribe el motivo en «Motivo de la cancelación (opcional)». Nos ayuda a mejorar.",
            "Pulsa «Cancelar pedido» y acepta la pregunta de confirmación.",
            "El pedido pasa a «Cancelado» y queda en tu lista, con el cambio anotado en el historial.",
          ],
        },
        { kind: "tip", text: "Una cancelación no se puede deshacer. Si te equivocas, haz el pedido de nuevo (puedes usar «Repetir pedido»)." },
        { kind: "text", text: "Si el pedido ya está confirmado y necesitas cambiarlo o anularlo, contacta con nosotros lo antes posible." },
      ],
    },
    {
      id: "preguntas",
      title: "Preguntas frecuentes",
      blocks: [
        {
          kind: "faq",
          items: [
            {
              question: "¿Puedo cambiar un pedido que ya he enviado?",
              answer: "No desde la aplicación. Si sigue «Pendiente», cancélalo y haz uno nuevo. Si ya está confirmado, contacta con nosotros.",
            },
            {
              question: "¿Por qué no veo el botón «Cancelar pedido»?",
              answer: "Porque el pedido ya no está «Pendiente». A partir de la confirmación solo podemos cancelarlo nosotros: contacta con nosotros.",
            },
            {
              question: "Al repetir un pedido, ¿por qué cambian los precios?",
              answer: "Porque un pedido nuevo se hace con tus precios de hoy. El pedido antiguo conserva siempre los precios con los que se hizo.",
            },
            {
              question: "Al repetir un pedido falta un producto. ¿Por qué?",
              answer: "Porque ahora mismo no se puede pedir: no está disponible, ya no está en el catálogo o no tiene precio en tu tarifa. El aviso te dice cuál es.",
            },
            {
              question: "¿Cuándo me llega el pedido?",
              answer: "El día que aparece en «Fecha de entrega». Cuando sale de nuestro almacén el estado cambia a «En reparto» y te enviamos un correo.",
            },
            {
              question: "¿Los importes incluyen IVA?",
              answer: "El total del pedido sí. En el detalle verás por separado la base imponible y el IVA de cada tipo.",
            },
            {
              question: "No encuentro un pedido antiguo.",
              answer: "La lista va de más reciente a más antiguo. Si hay varias páginas, pulsa «Anteriores» al final de la lista.",
            },
          ],
        },
      ],
    },
  ],
};

const ADMIN_ORDERS: Manual = {
  id: "pedidos-administracion",
  title: "Pedidos",
  audience: "ADMIN",
  summary: "Cómo encontrar pedidos, avanzarlos de estado, cancelarlos, crear su albarán y qué ve el cliente en cada paso.",
  sections: [
    {
      id: "para-que-sirve",
      title: "Para qué sirve esta página",
      blocks: [
        {
          kind: "text",
          text: "«Pedidos» reúne todos los pedidos de todos los clientes. Es el punto de partida del día a día: revisas lo que ha entrado, lo confirmas, lo avanzas mientras se prepara y se reparte, y desde cada pedido creas su albarán.",
        },
        { kind: "text", text: "El orden habitual de trabajo es: «Pedidos» (confirmar), «Preparación» (cuánto preparar de cada producto), «Hoja de reparto» (qué lleva cada ruta) y «Albaranes»." },
        { kind: "tip", text: "«Ver recorrido», en la cabecera, enseña las partes de la pantalla en unos segundos." },
      ],
    },
    {
      id: "buscar-filtrar",
      title: "Buscar y filtrar",
      blocks: [
        { kind: "text", text: "Arriba de la lista hay un formulario para quedarte solo con los pedidos que te interesan. Puedes combinar varios filtros a la vez." },
        image("/manuales/pedidos-administracion/filtros.png", 1096, 80, "Formulario de filtros con buscador, estado, fecha de entrega, ruta y los botones Filtrar y Limpiar filtros", "Los filtros de la lista de pedidos."),
        {
          kind: "terms",
          items: [
            { term: "Buscar", text: "Escribe parte del nombre del cliente o del número de pedido." },
            { term: "Estado", text: "Muestra solo los pedidos en un estado, por ejemplo los «Pendiente» que faltan por confirmar." },
            { term: "Fecha de entrega", text: "Muestra los pedidos que se entregan ese día." },
            { term: "Ruta", text: "Muestra los pedidos de los clientes asignados a una ruta de reparto." },
            { term: "Filtrar", text: "Aplica los filtros elegidos." },
            { term: "Limpiar filtros", text: "Aparece cuando hay algún filtro puesto y vuelve a mostrar todos los pedidos." },
          ],
        },
        { kind: "text", text: "Debajo de los filtros se indica cuántos pedidos cumplen la búsqueda. Si son muchos, la lista se divide en páginas con «Anterior» y «Siguiente»." },
        { kind: "tip", text: "Los filtros quedan en la dirección de la página: puedes guardarla en favoritos, por ejemplo con «Pendiente» puesto, para ir directo a lo que falta por confirmar." },
      ],
    },
    {
      id: "la-lista",
      title: "La lista de pedidos",
      blocks: [
        image("/manuales/pedidos-administracion/lista.png", 1096, 354, "Lista de pedidos con número, estado, cliente, fecha de entrega, fecha del pedido, número de productos e importe", "Cada tarjeta es un pedido; púlsala para abrirlo."),
        {
          kind: "terms",
          items: [
            { term: "Número y estado", text: "El identificador del pedido y la etiqueta de su estado actual." },
            { term: "Cliente", text: "El nombre del negocio que hizo el pedido." },
            { term: "Entrega", text: "El día de reparto que eligió el cliente." },
            { term: "Pedido el", text: "Cuándo lo hizo." },
            { term: "Importe", text: "El total con IVA, calculado en el servidor con la tarifa del cliente en ese momento." },
          ],
        },
      ],
    },
    {
      id: "estados",
      title: "Los estados y quién puede cambiarlos",
      blocks: [
        {
          kind: "text",
          text: "Todo pedido sigue el mismo camino: «Pendiente», «Confirmado», «En preparación», «Listo para reparto», «En reparto» y «Entregado». No se puede saltar un paso ni volver atrás. Desde cualquier estado anterior a «Entregado» se puede pasar a «Cancelado».",
        },
        {
          kind: "terms",
          items: [
            { term: "Pendiente", text: "Recién hecho por el cliente. Revísalo y confírmalo. Es el único estado en el que el cliente puede cancelarlo por su cuenta." },
            { term: "Confirmado", text: "Aceptado. Cuenta para «Preparación». El cliente recibe un correo." },
            { term: "En preparación", text: "Se está preparando. Desde aquí ya se puede crear el albarán." },
            { term: "Listo para reparto", text: "Preparado, esperando la salida de la ruta." },
            { term: "En reparto", text: "Ha salido hacia el cliente. El cliente recibe un correo." },
            { term: "Entregado", text: "Final del recorrido. Ya no admite cambios de estado." },
            { term: "Cancelado", text: "No se va a servir. Hay que escribir el motivo y el cliente lo recibe por correo." },
          ],
        },
        { kind: "tip", text: "Los pasos de preparación son internos: el cliente solo recibe correo al confirmar, al salir a reparto y al cancelar. Cuando entra un pedido nuevo te llega un correo a la dirección de «Ajustes»." },
      ],
    },
    {
      id: "detalle",
      title: "El detalle de un pedido",
      blocks: [
        image("/manuales/pedidos-administracion/detalle.png", 1096, 276, "Cabecera del pedido con estado, cliente, fecha de entrega, dirección, ruta actual del cliente y fecha del pedido", "Los datos del pedido y del cliente."),
        {
          kind: "terms",
          items: [
            { term: "Cliente", text: "Enlace a la ficha del cliente, para ver sus datos, su tarifa y sus otros pedidos." },
            { term: "Fecha de entrega", text: "El día elegido por el cliente." },
            { term: "Dirección de entrega", text: "Copia de la dirección del cliente en el momento del pedido." },
            { term: "Ruta actual del cliente", text: "La ruta asignada hoy al cliente. Si cambias la ruta del cliente, aquí verás la nueva." },
            { term: "Realizado", text: "Fecha y hora del pedido." },
            { term: "Observaciones del cliente", text: "Lo que escribió el cliente al confirmar, por ejemplo un horario de entrega." },
          ],
        },
        image("/manuales/pedidos-administracion/productos.png", 1096, 306, "Productos del pedido con referencia, cantidad, precio, IVA e importe, y los totales", "«Productos»: el pedido tal y como se hizo."),
        {
          kind: "text",
          text: "«Productos» muestra cada línea con su referencia, la cantidad, el precio por unidad, el IVA y, si el formato lo tiene, el peso aproximado. Los precios, nombres e IVA se guardaron al hacer el pedido y no cambian aunque después cambies el catálogo o la tarifa.",
        },
      ],
    },
    {
      id: "cambiar-estado",
      title: "Cambiar el estado",
      blocks: [
        image("/manuales/pedidos-administracion/cambiar-estado.png", 1096, 188, "Formulario Cambiar estado con la lista Nuevo estado, el campo Motivo y el botón Cambiar estado", "«Cambiar estado»: solo ofrece los pasos permitidos."),
        {
          kind: "steps",
          items: [
            "Abre el pedido desde la lista.",
            "En «Nuevo estado» elige el siguiente paso. Solo aparecen los cambios permitidos desde el estado actual.",
            "Si vas a cancelarlo, escribe el motivo en «Motivo (obligatorio para cancelar)». El cliente lo verá en el correo.",
            "Pulsa «Cambiar estado». Si es una cancelación, la aplicación te pide que lo confirmes.",
            "El estado nuevo aparece arriba y el cambio queda anotado en «Historial» con la fecha y la hora.",
          ],
        },
        {
          kind: "text",
          text: "Si otra persona cambia el mismo pedido a la vez, verás el aviso «El estado del pedido ha cambiado mientras tanto. Recarga la página.» Recarga y revisa el estado antes de volver a intentarlo.",
        },
        { kind: "tip", text: "Cuando un pedido está «Entregado» o «Cancelado», el formulario desaparece: ya no admite más cambios." },
      ],
    },
    {
      id: "albaranes",
      title: "Crear y emitir el albarán",
      blocks: [
        {
          kind: "text",
          text: "El albarán es el documento de entrega. No es una factura. Se crea desde el pedido cuando está «En preparación» o más adelante, y solo puede haber uno activo por pedido.",
        },
        image("/manuales/pedidos-administracion/albaranes.png", 1096, 150, "Sección Albaranes del pedido con el botón Crear albarán", "La sección «Albaranes» del pedido."),
        {
          kind: "steps",
          items: [
            "En la sección «Albaranes» del pedido, pulsa «Crear albarán». Se abre un borrador.",
            "En «Lo entregado», anota la cantidad que realmente se entrega de cada producto (0 si no se entregó). En los paquetes de peso aproximado puedes anotar además el «Peso real (kg)».",
            "Pulsa «Guardar borrador». Puedes dejarlo y seguir más tarde.",
            "Elige el «Tipo de albarán»: «Sin precios (no valorado)» o «Con precio unitario e IVA (valorado)».",
            "Pulsa «Emitir albarán». Recibe su número y ya no se puede modificar.",
            "Descarga el PDF para imprimirlo o enviarlo.",
          ],
        },
        image("/manuales/pedidos-administracion/albaran-borrador.png", 1096, 421, "Borrador de albarán con la cantidad entregada de cada producto y el botón Guardar borrador", "El borrador: aquí se anota lo entregado."),
        {
          kind: "list",
          items: [
            "Lo entregado se anota en el albarán; el pedido nunca se modifica.",
            "Si un albarán emitido tiene un error, ábrelo, pulsa «Anular albarán» con el motivo y crea uno nuevo desde el pedido. El anulado se conserva.",
            "Para emitir hacen falta los datos fiscales de la empresa. Si faltan, la página te lleva a «Ajustes».",
          ],
        },
      ],
    },
    {
      id: "historial",
      title: "El historial",
      blocks: [
        image("/manuales/pedidos-administracion/historial.png", 1096, 150, "Historial del pedido con cada cambio de estado, la fecha, quién lo hizo y el motivo", "«Historial»: todos los cambios, con fecha y autor."),
        { kind: "text", text: "Cada cambio de estado queda anotado con la fecha y la hora, quién lo hizo (cliente o administración) y el motivo si lo hubo. El historial no se puede borrar ni editar." },
      ],
    },
    {
      id: "preguntas",
      title: "Preguntas frecuentes",
      blocks: [
        {
          kind: "faq",
          items: [
            {
              question: "¿Puedo modificar las cantidades o los precios de un pedido?",
              answer: "No. El pedido es la copia fija de lo que pidió el cliente. Lo que realmente se entrega se anota en el albarán.",
            },
            {
              question: "Me he equivocado de estado. ¿Puedo volver atrás?",
              answer: "No. Los estados solo avanzan. Si el pedido no se va a servir, cancélalo con el motivo; si solo te adelantaste, sigue el flujo con normalidad.",
            },
            {
              question: "¿Por qué no aparece «Crear albarán»?",
              answer: "Porque el pedido aún no está «En preparación», o porque ya tiene un albarán activo. Para hacer otro, anula primero el que existe.",
            },
            {
              question: "¿El cliente se entera de los cambios?",
              answer: "Ve siempre el estado actual en «Mis pedidos». Además recibe un correo al confirmar, al pasar a «En reparto» y al cancelar.",
            },
            {
              question: "¿Por qué un pedido no sale en «Preparación»?",
              answer: "«Preparación» solo suma los pedidos confirmados, en preparación y listos para reparto. Marca «Incluir pedidos pendientes de confirmar» para contar también los pendientes.",
            },
            {
              question: "El cliente quiere cambiar su pedido. ¿Qué hago?",
              answer: "Si sigue «Pendiente», el cliente puede cancelarlo y hacer otro. Si ya está confirmado, cancélalo tú con el motivo y pídele que haga uno nuevo.",
            },
            {
              question: "¿Los importes los calcula el cliente?",
              answer: "No. Precios, IVA y totales se calculan siempre en el servidor con la tarifa del cliente en el momento del pedido.",
            },
          ],
        },
      ],
    },
  ],
};

export const MANUALS: readonly Manual[] = [CUSTOMER_ORDERS, ADMIN_ORDERS];

const BY_ROUTE: Readonly<Record<string, Manual>> = {
  "/pedidos": CUSTOMER_ORDERS,
  "/pedidos/[id]": CUSTOMER_ORDERS,
  "/admin/pedidos": ADMIN_ORDERS,
  "/admin/pedidos/[id]": ADMIN_ORDERS,
};

export const manualFor = (route: string): Manual | undefined => BY_ROUTE[route];
export const manualById = (id: string): Manual | undefined => MANUALS.find((manual) => manual.id === id);
