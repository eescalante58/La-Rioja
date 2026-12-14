import { useState } from "react";
import type { Seller } from "@/types/bingo";

/**
 * Pide los vendedores del evento a /api/bingo/sellers y devuelve los
 * nombres únicos ordenados. Devuelve `null` si la respuesta no trae datos
 * (success falso); lanza si la red o el JSON fallan, para que cada diálogo
 * decida cómo tratarlo.
 */
export async function fetchSellers(
  companyId: number | string,
  eventId: string,
): Promise<string[] | null> {
  const res = await fetch(
    `/api/bingo/sellers?companyId=${companyId}&eventId=${encodeURIComponent(eventId)}`,
  );
  const sellersRes = await res.json();
  if (!(sellersRes.success && sellersRes.data)) return null;
  const uniqueSellers = Array.from(
    new Set((sellersRes.data as Seller[]).map((s) => s.sold_by).filter(Boolean)),
  ) as string[];
  return uniqueSellers.sort();
}

/** Sugerencias de vendedor filtradas según lo digitado (o todas si está vacío). */
export function filterSellers(sellers: string[], query: string): string[] {
  const q = query.trim().toLowerCase();
  return q ? sellers.filter((s) => s.toLowerCase().includes(q)) : sellers;
}

/** Lista de vendedores del evento, usada como ayuda de autocompletado. */
export function useSellers() {
  const [sellers, setSellers] = useState<string[]>([]);

  /** Agrega vendedores extra (p. ej. los del historial de facturas), sin repetir. */
  const addSellers = (extra: Iterable<string>) => {
    setSellers((prev) => Array.from(new Set([...prev, ...extra])).sort());
  };

  return { sellers, setSellers, addSellers };
}
