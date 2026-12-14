/**
 * Utilidades de navegador para la clave de kiosko.
 *
 * La estación (/ruleta, /tombola, /tombola/monitor) pide la clave una vez
 * por sorteo y la guarda en este navegador (localStorage); después la envía
 * en el header `x-kiosk-key` de cada llamada protegida. Es el mismo header
 * que valida `src/lib/kiosk-key.ts` en el servidor.
 */

/** Header con el que se envía la clave (debe coincidir con el servidor). */
export const KIOSK_KEY_HEADER = "x-kiosk-key";

/** Clave de localStorage: una por sorteo, cada sorteo tiene la suya. */
function storageKey(wheelId: number): string {
  return `larioja:kiosk-key:${wheelId}`;
}

/** Lee la clave guardada de un sorteo, o null si no hay (o no hay storage). */
export function getStoredKioskKey(wheelId: number): string | null {
  try {
    return window.localStorage.getItem(storageKey(wheelId));
  } catch {
    return null;
  }
}

/** Guarda la clave de un sorteo en este navegador. */
export function storeKioskKey(wheelId: number, key: string): void {
  try {
    window.localStorage.setItem(storageKey(wheelId), key.trim());
  } catch {
    // Sin storage (modo privado estricto): se volverá a pedir en cada recarga.
  }
}

/** Olvida la clave guardada (p. ej. porque el servidor la rechazó). */
export function clearKioskKey(wheelId: number): void {
  try {
    window.localStorage.removeItem(storageKey(wheelId));
  } catch {
    // nada que limpiar
  }
}

/** Header con la clave guardada del sorteo (vacío si aún no se ingresó). */
export function kioskHeaders(wheelId: number): Record<string, string> {
  const key = getStoredKioskKey(wheelId);
  return key ? { [KIOSK_KEY_HEADER]: key } : {};
}

/** true si la respuesta del servidor indica clave de kiosko ausente/incorrecta. */
export function isKioskAuthError(json: unknown): boolean {
  const code = (json as { code?: unknown } | null)?.code;
  return typeof code === "string" && code.startsWith("KIOSK_KEY_");
}
