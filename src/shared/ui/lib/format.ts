const DATE_FORMAT = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeZone: "Europe/Madrid" });
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});

export const formatDate = (date: Date): string => DATE_FORMAT.format(date);
export const formatDateTime = (date: Date): string => DATE_TIME_FORMAT.format(date);
