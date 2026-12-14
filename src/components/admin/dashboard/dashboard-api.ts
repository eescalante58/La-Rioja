import type { InvoiceWithCards } from "@/types/bingo";

/** Forma común de las respuestas JSON de los Route Handlers del dashboard. */
export interface DashApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * GET JSON al Route Handler /api/dashboard (sin re-render RSC:
 * las Server Actions re-renderizaban la página completa por llamada).
 *
 * @typeParam R - Forma completa de la respuesta esperada.
 * @param view - Vista solicitada (`?view=`).
 * @param query - Parámetros adicionales ya codificados (empiezan con `&`).
 */
export const dashApi = <R = DashApiResponse>(
  view: string,
  query = "",
): Promise<R> =>
  fetch(`/api/dashboard?view=${view}${query}`).then((r) => r.json());

/**
 * Fetches a full invoice (with associated card numbers) via the /api/invoice
 * route handler. Route handlers return plain JSON and do NOT trigger the
 * page RSC re-render that server actions cause on every call.
 */
export const fetchInvoiceByNumber = async (
  invoiceNumber: string | number,
): Promise<DashApiResponse<InvoiceWithCards>> => {
  const res = await fetch(
    `/api/invoice?n=${encodeURIComponent(invoiceNumber)}`,
  );
  return res.json();
};
