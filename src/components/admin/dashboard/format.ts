/**
 * Formatea `events.event_date` (columna `date` sin hora) en es-SV;
 * interpretada en UTC para no desplazar el día por zona horaria.
 */
export const formatEventDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-SV", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
};

/** Formatea un monto en dólares (en-US, USD). */
export const formatCurrency = (val: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(val);
};
