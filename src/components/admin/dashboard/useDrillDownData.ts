import { useEffect, useRef, useState } from "react";
import { dashApi, type DashApiResponse } from "./dashboard-api";

/**
 * Carga inicial de una ventana de detalle desde `/api/dashboard`.
 *
 * La ventana se monta ya "abierta" y no se pinta (`isLoading`) hasta tener
 * datos. Si la carga falla muestra el mismo `alert` de siempre y pide cerrar,
 * de modo que el usuario nunca ve una ventana vacía.
 *
 * @param view - Vista de `/api/dashboard`.
 * @param query - Parámetros adicionales (empiezan con `&`).
 * @param errorPrefix - Texto del `alert` de error (se le anexa el motivo).
 * @param onClose - Cierra la ventana si la carga falla.
 * @param emptyValue - Si se indica, un `success` sin `data` es válido y usa este valor.
 */
export function useDrillDownData<T>(
  view: string,
  query: string,
  errorPrefix: string,
  onClose: () => void,
  emptyValue?: T,
) {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    dashApi<DashApiResponse<T>>(view, query).then((res) => {
      if (cancelled) return;
      if (res.success && (res.data || emptyValue !== undefined)) {
        setData((res.data ?? emptyValue) as T);
        setIsLoading(false);
      } else {
        alert(errorPrefix + (res.error || "Sin datos"));
        onCloseRef.current();
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, query]);

  return { data, setData, isLoading };
}
