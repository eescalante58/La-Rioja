import "server-only";
import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Tables } from "@/types/database";
import {
  authorizeKiosk,
  requireWheelSalt,
  WheelSaltMissingError,
} from "@/lib/kiosk-key";

/**
 * Lógica común de los giros públicos de ruleta (`POST /api/wheel/spin`) y
 * tómbola (`POST /api/tombola/spin`).
 *
 * Aquí vive lo que ambas rutas hacían igual: leer el id, cargar el sorteo
 * publicado, validar la clave de kiosko, exigir `WHEEL_SALT`, aplicar el
 * límite de premios, firmar el giro y auditarlo en `wheel_spins`.
 * Cada ruta conserva lo suyo (armar segmentos / elegir cartón, stock y
 * marcado de ganador) y decide cuándo llamar a estas funciones: el orden de
 * las validaciones es parte del contrato con las pantallas.
 */

/** Fila de `wheel_configs` tal como la leen las rutas de giro (incluye el hash de la clave). */
export type DrawConfig = Tables<"wheel_configs">;

/** Resultado de leer el id del sorteo de la URL. */
export type ParsedWheelId =
  | { ok: true; wheelId: number }
  | { ok: false; response: NextResponse };

/**
 * Lee `?id=` de la petición. Responde 400 con `missingMessage` si falta.
 * Igual que antes, el valor se convierte con `parseInt` sin más validación.
 */
export function parseWheelId(
  request: NextRequest,
  missingMessage: string,
): ParsedWheelId {
  const { searchParams } = new URL(request.url);
  const wheelIdStr = searchParams.get("id");

  if (!wheelIdStr) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: missingMessage },
        { status: 400 },
      ),
    };
  }
  return { ok: true, wheelId: parseInt(wheelIdStr) };
}

/** Opciones de `openDraw` propias de cada ruta. */
export interface OpenDrawOptions {
  /** Mensaje 404 cuando el sorteo no existe o no está publicado. */
  notFoundMessage: string;
  /**
   * Validación propia de la ruta que corre DESPUÉS de autorizar y ANTES de
   * exigir `WHEEL_SALT` (la tómbola rechaza aquí el modo Premios).
   * Devuelve la respuesta de rechazo o `null` para continuar.
   */
  precheck?: (cfg: DrawConfig) => NextResponse | null;
}

/** Resultado de abrir un sorteo para girar. */
export type OpenedDraw =
  | { ok: false; response: NextResponse }
  | { ok: true; cfg: DrawConfig; salt: string };

/**
 * Pasos comunes previos al giro, en este orden:
 * 1. Carga el sorteo publicado (404 con `notFoundMessage` si no existe).
 * 2. Valida la clave de kiosko o la sesión de administrador (401).
 * 3. Ejecuta `precheck` de la ruta, si hay.
 * 4. Lee `WHEEL_SALT`; si falta lanza `WheelSaltMissingError` (la ruta la
 *    convierte en 500 con `drawErrorResponse`) antes de tocar datos.
 */
export async function openDraw(
  request: NextRequest,
  supabase: SupabaseClient,
  wheelId: number,
  options: OpenDrawOptions,
): Promise<OpenedDraw> {
  const { data: cfg, error } = await supabase
    .from("wheel_configs")
    .select("*")
    .eq("id", wheelId)
    .eq("published", true)
    .single();

  if (error || !cfg) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: options.notFoundMessage },
        { status: 404 },
      ),
    };
  }

  const denied = await authorizeKiosk(request, cfg);
  if (denied) return { ok: false, response: denied };

  const rejected = options.precheck?.(cfg) ?? null;
  if (rejected) return { ok: false, response: rejected };

  const salt = requireWheelSalt();
  return { ok: true, cfg, salt };
}

/** Premios entregados por una ruleta: giros auditados con premio. */
export async function countAwardedSpins(
  supabase: SupabaseClient,
  wheelId: number,
): Promise<number> {
  const { count } = await supabase
    .from("wheel_spins")
    .select("id", { count: "exact", head: true })
    .eq("wheel_id", wheelId)
    .not("prize_label", "is", null);
  return count ?? 0;
}

/** Premios entregados por una tómbola: cartones ya marcados como ganadores. */
export async function countTableWinners(
  supabase: SupabaseClient,
  table: string,
  wheelId: number,
): Promise<number> {
  const { count } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("wheel_id", wheelId)
    .eq("is_winner", true);
  return count ?? 0;
}

/** Cómo se informa el límite de premios en cada ruta. */
export interface PrizeLimitOptions {
  /** Texto del error según el total de premios configurados. */
  message: (prizesNumber: number) => string;
  /** Nombre del campo con el conteo en el JSON (`spinsCount` / `winnerCount`). */
  deliveredKey: "spinsCount" | "winnerCount";
}

/**
 * Compara los premios entregados con `prizes_number` (0 = sin límite).
 * Si ya se alcanzó, devuelve la respuesta 400 `finished: true`; si no, `null`.
 */
export function checkPrizeLimit(
  cfg: DrawConfig,
  delivered: number,
  options: PrizeLimitOptions,
): NextResponse | null {
  const prizesNumber = cfg.prizes_number ?? 0;
  if (prizesNumber > 0 && delivered >= prizesNumber) {
    return NextResponse.json(
      {
        success: false,
        finished: true,
        error: options.message(prizesNumber),
        [options.deliveredKey]: delivered,
        prizesNumber,
      },
      { status: 400 },
    );
  }
  return null;
}

/** Datos del giro que se firman y se auditan. */
export interface SpinRecord {
  /** Segmento ganador (ruleta de premios); `null` en tómbola y cartones. */
  itemId: number | null;
  winnerLabel: string;
  /** Cartón ganador; `undefined` si el segmento no es un cartón. */
  cardNumber?: number | null;
  /** Premio entregado; `null` si el giro no otorga premio. */
  prizeLabel: string | null;
}

/** Datos que entran en el hash de verificación de un giro. */
export interface VerificationHashInput {
  wheelId: number;
  itemId: number | null;
  label: string;
  cardNumber?: number | null;
  spunAt: string;
  salt: string;
}

/**
 * Hash de verificación (SHA-256 hex) del giro, con el formato histórico
 * `wheelId|itemId|label|cardNumber|spunAt|salt`. Los valores nulos o
 * ausentes se escriben como texto (`null` / `undefined`) exactamente como
 * lo hacían las rutas; cambiar el formato invalidaría los hashes guardados.
 */
export function computeVerificationHash(input: VerificationHashInput): string {
  const { wheelId, itemId, label, cardNumber, spunAt, salt } = input;
  const hashData = `${wheelId}|${itemId}|${label}|${cardNumber}|${spunAt}|${salt}`;
  return createHash("sha256").update(hashData).digest("hex");
}

/**
 * Firma el giro y lo inserta en `wheel_spins` (giro público: `spun_by` nulo).
 * Devuelve el error de la inserción tal cual; cada ruta decide qué hacer
 * (la ruleta compensa el stock, la tómbola solo lo registra en el log).
 */
export async function recordSpin(
  supabase: SupabaseClient,
  cfg: DrawConfig,
  salt: string,
  spin: SpinRecord,
) {
  const spunAt = new Date().toISOString();
  const verificationHash = computeVerificationHash({
    wheelId: cfg.id,
    itemId: spin.itemId,
    label: spin.winnerLabel,
    cardNumber: spin.cardNumber,
    spunAt,
    salt,
  });

  const { error } = await supabase.from("wheel_spins").insert({
    wheel_id: cfg.id,
    company_id: cfg.company_id,
    event_id: cfg.event_id,
    mode: cfg.mode,
    wheel_name: cfg.wheel_name,
    item_id: spin.itemId,
    winner_label: spin.winnerLabel,
    card_number: spin.cardNumber ?? null,
    prize_label: spin.prizeLabel,
    spun_by: null, // giro público
    spun_at: spunAt,
    verification_hash: verificationHash,
  });
  return { error };
}

/**
 * Respuesta 500 de un error no controlado en una ruta de giro. Si falta
 * `WHEEL_SALT` informa el motivo (`WHEEL_SALT_MISSING`); en cualquier otro
 * caso devuelve el mensaje genérico y deja el detalle en el log del servidor.
 */
export function drawErrorResponse(err: unknown, logLabel: string): NextResponse {
  if (err instanceof WheelSaltMissingError) {
    console.error(err.message);
    return NextResponse.json(
      { success: false, error: err.message, code: "WHEEL_SALT_MISSING" },
      { status: 500 },
    );
  }
  console.error(logLabel, err);
  return NextResponse.json(
    { success: false, error: "Internal Server Error" },
    { status: 500 },
  );
}
