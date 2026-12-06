/** Public API of the delivery module: routes, route sheet and delivery notes (ADR-0020). */
export type { DeliveryNoteLine, DeliveryNoteStatus } from "./domain/delivery-note";
export { DELIVERY_NOTE_STATUSES, MAX_DELIVERED_MILLI } from "./domain/delivery-note";
export type {
  CompanyDocumentSource,
  DeliveryAddress,
  DeliveryDayOrder,
  DeliveryNote,
  DeliveryNoteDocument,
  DeliveryNoteRenderer,
  DeliveryNoteSnapshot,
  DeliveryOrder,
  DeliveryOrderSource,
  DocumentSupplier,
  Route,
  RouteRef,
} from "./application/ports";
export { OBSERVATIONS_MAX_LENGTH, VOID_REASON_MAX_LENGTH } from "./application/inputs";
export {
  makeAssignCustomerRoute,
  makeCreateRoute,
  makeGetCustomerRoute,
  makeGetRouteSheet,
  makeListRoutes,
  makeUpdateRoute,
  type RouteSheet,
} from "./application/routes";
export {
  makeCreateDeliveryNoteDraft,
  makeDiscardDeliveryNoteDraft,
  makeGetDeliveryNote,
  makeGetOrderDeliveryNotes,
  makeIssueDeliveryNote,
  makeRenderDeliveryNotePdf,
  makeSaveDeliveryNoteDraft,
  makeVoidDeliveryNote,
  type DeliveryNoteView,
  type OrderDeliveryNotes,
} from "./application/delivery-notes";
