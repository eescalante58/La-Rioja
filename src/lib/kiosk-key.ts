import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { checkAdmin } from "@/app/api/bingo/check-admin";

/**
 * Clave de kiosko por sorteo (ruleta/tómbola).
 *
 * Las estaciones públicas (/ruleta, /tombola, /tombola/monitor) no hacen
 * login; en su lugar envían la clave del sorteo en el header
 * `x-kiosk-key`. En `wheel_configs.kiosk_key_hash` solo se guarda el
 * SHA-256 de la clave. Una sesión de administrador activa también autoriza.
 */

/**
 * Columnas de `wheel_configs` que pueden llegar a páginas públicas.
 * Lista explícita (nunca `select("*")`): excluye `kiosk_key_hash` y
 * `created_by`. Toda lectura de wheel_configs cuyo resultado se devuelva
 * a un cliente debe usar esta constante.
 */
export const PUBLIC_WHEEL_CONFIG_COLUMNS =
  "id, company_id, event_id, mode, wheel_name, published, time_rotation, is_automatic_rotation, automatic_timeout_rotation, prizes_number, created_at, updated_at";

/** Header HTTP con el que las estaciones envían la clave. */
export const KIOSK_KEY_HEADER = "x-kiosk-key";

/** Alfabeto sin caracteres ambiguos (sin 0/O, 1/I/L) para teclear sin errores. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/**
 * 28 caracteres de un alfabeto de 31 símbolos = 28 × log2(31) ≈ 138,7 bits
 * de azar (mínimo exigido: 128 bits = 26 caracteres).
 */
const KEY_LENGTH = 28;

/** Normaliza lo tecleado: mayúsculas y solo alfanuméricos (quita guiones/espacios). */
export function normalizeKioskKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Genera una clave aleatoria legible en 7 grupos de 4, p. ej. `K7M2-9QXP-4TDH-W3NB-...`. */
export function generateKioskKey(): string {
  let key = "";
  for (let i = 0; i < KEY_LENGTH; i++) {
    key += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return key.match(/.{4}/g)!.join("-");
}

/** SHA-256 (hex) de la clave normalizada: lo único que se persiste. */
export function hashKioskKey(key: string): string {
  return createHash("sha256").update(normalizeKioskKey(key)).digest("hex");
}

/**
 * Compara la clave recibida contra el hash guardado en tiempo constante.
 * Se comparan hashes (longitud fija de 32 bytes), así la longitud de lo
 * tecleado tampoco se filtra.
 */
export function verifyKioskKey(
  provided: string | null | undefined,
  storedHash: string | null | undefined,
): boolean {
  if (!provided || !storedHash) return false;
  const a = Buffer.from(hashKioskKey(provided), "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Datos mínimos de un sorteo para autorizar el acceso. */
export interface KioskProtectedWheel {
  company_id: number;
  kiosk_key_hash: string | null;
}

/**
 * Autoriza una llamada de estación. Devuelve `null` si se permite o la
 * `NextResponse` 401 a devolver. Permite: clave de kiosko válida del sorteo,
 * o sesión de administrador activa con acceso a la empresa del sorteo.
 *
 * Los códigos `KIOSK_KEY_REQUIRED` / `KIOSK_KEY_INVALID` / `KIOSK_KEY_NOT_SET`
 * permiten a la estación pedir la clave de nuevo.
 */
export async function authorizeKiosk(
  request: NextRequest,
  wheel: KioskProtectedWheel,
): Promise<NextResponse | null> {
  const provided = request.headers.get(KIOSK_KEY_HEADER);

  if (verifyKioskKey(provided, wheel.kiosk_key_hash)) return null;

  const admin = await checkAdmin(wheel.company_id);
  if ("user" in admin && admin.user) return null;

  let code: "KIOSK_KEY_REQUIRED" | "KIOSK_KEY_INVALID" | "KIOSK_KEY_NOT_SET";
  let error: string;
  if (!wheel.kiosk_key_hash) {
    code = "KIOSK_KEY_NOT_SET";
    error =
      "Este sorteo no tiene clave de kiosko. Un administrador debe generarla desde Admin › Bingo › Ruletas.";
  } else if (!provided) {
    code = "KIOSK_KEY_REQUIRED";
    error = "Se requiere la clave de kiosko de este sorteo.";
  } else {
    code = "KIOSK_KEY_INVALID";
    error = "Clave de kiosko incorrecta.";
  }
  return NextResponse.json(
    { success: false, error, code },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

/** Error lanzado cuando falta la variable de entorno WHEEL_SALT. */
export class WheelSaltMissingError extends Error {
  constructor() {
    super(
      "Falta configurar la variable de entorno WHEEL_SALT en el servidor. El giro no se puede auditar sin ella.",
    );
    this.name = "WheelSaltMissingError";
  }
}

/** Devuelve WHEEL_SALT o lanza `WheelSaltMissingError` (sin valor de respaldo). */
export function requireWheelSalt(): string {
  const salt = process.env.WHEEL_SALT;
  if (!salt || salt.trim() === "") throw new WheelSaltMissingError();
  return salt;
}
