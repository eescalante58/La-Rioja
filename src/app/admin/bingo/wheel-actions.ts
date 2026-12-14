"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { withRole, withCompanyAccess } from "@/lib/auth/guards";
import { randomInt, createHash } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Tables } from "@/types/database";
import { generateKioskKey, hashKioskKey, requireWheelSalt, WheelSaltMissingError } from "@/lib/kiosk-key";

/**
 * Server actions del módulo Ruleta La Rioja.
 *
 * Modelo: una "ruleta" es un wheel_configs (company_id + event_id + mode +
 * wheel_name). Los segmentos viven en wheel_items (modo Premios y
 * Participantes); en modo Cartones los segmentos se generan al vuelo desde
 * `cards` con card_status = 'Vendido'. Cada giro se audita en wheel_spins.
 *
 * Seguridad: las operaciones admin pasan por withRole/withCompanyAccess;
 * la lectura pública y el registro de giros usan service role filtrando
 * estrictamente por ruletas publicadas.
 */

const WHEEL_MODES = ["Premios", "Cartones", "Participantes"] as const;

/** Sanitiza texto eliminando etiquetas HTML. */
function sanitizeInput(str: string): string {
  if (!str) return "";
  return str.replace(/<[^>]*>/g, "");
}

const wheelConfigSchema = z.object({
  id: z.number().int().positive().optional(),
  company_id: z.number().int().positive(),
  event_id: z.string().min(1),
  mode: z.enum(WHEEL_MODES),
  wheel_name: z.string().min(1).max(80),
  // Duración del giro de la tómbola en segundos.
  // Requerido (>0) en Cartones/Participantes; forzado a 0 en Premios.
  time_rotation: z.number().int().min(0).max(300).default(0),
  is_automatic_rotation: z.boolean().default(false),
  automatic_timeout_rotation: z.number().int().min(0).max(3600).default(5),
  // 0 = sin límite; un valor >0 limita los giros/premios de la ruleta.
  prizes_number: z.number().int().min(0).default(0),
});

const wheelItemSchema = z.object({
  label: z.string().min(1).max(120),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  quantity: z.number().int().min(0).default(1),
  initial_quantity: z.number().int().min(0).optional(),
  position: z.number().int().min(0).nullable().optional(),
  is_active: z.boolean().default(true),
  // false = segmento sin derecho a premio (solo modo Premios): participa
  // siempre, no descuenta stock y se intercala sin adyacentes al guardar.
  is_prize: z.boolean().default(true),
});

/**
 * Mezcla Fisher-Yates con randomInt criptográfico.
 */
function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Intercala los segmentos sin premio entre los premiados de forma
 * aleatoria garantizando que no queden adyacentes: la ruleta es circular
 * y con P premios hay P huecos, así que cada "sin premio" ocupa un hueco
 * distinto. Si los sin-premio superan a los premios, los excedentes se
 * reparten por hueco (adyacencia inevitable, se advierte en la UI).
 */
function interleaveNoPrize<T extends { is_prize?: boolean }>(items: T[]): T[] {
  const prizes = items.filter((i) => i.is_prize !== false);
  const losers = items.filter((i) => i.is_prize === false);
  if (losers.length === 0 || prizes.length === 0) return items;

  const gapPool = shuffleArray(prizes.map((_, i) => i));
  const gapOf = losers.map((_, i) => gapPool[i % gapPool.length]);

  const ordered: T[] = [];
  prizes.forEach((prize, i) => {
    ordered.push(prize);
    losers.forEach((loser, li) => {
      if (gapOf[li] === i) ordered.push(loser);
    });
  });
  return ordered;
}

// ============================================================================
// ADMIN — lectura
// ============================================================================

/**
 * Devuelve las ruletas de un evento con sus items ordenados por position.
 * En modo Cartones no hay items persistidos (se generan desde cards).
 */
async function getWheelsInternal(companyId: number, eventId: string) {
  const supabase = createAdminClient();

  const { data: configs, error: cfgError } = await supabase
    .from("wheel_configs")
    .select("*")
    .eq("company_id", companyId)
    .eq("event_id", eventId)
    .order("mode")
    .order("wheel_name");

  if (cfgError) return { error: cfgError.message };

  const wheelIds = (configs || []).map((c) => c.id);
  const { data: items, error: itemsError } = wheelIds.length
    ? await supabase
        .from("wheel_items")
        .select("*")
        .in("wheel_id", wheelIds)
        .order("position", { ascending: true, nullsFirst: false })
        .order("id")
    : { data: [], error: null };

  if (itemsError) return { error: itemsError.message };

  // Premios ya sorteados por ruleta (modos tómbola): cuenta filas
  // is_winner de la tabla que corresponde a cada modo.
  const winnerCounts = new Map<number, number>();
  const wheelIdsByMode = (mode: string) =>
    (configs || []).filter((c) => c.mode === mode).map((c) => c.id);
  const participantTables: [string, number[]][] = [
    ["wheel_participating_cards", wheelIdsByMode("Cartones")],
    ["wheels_presents_cards", wheelIdsByMode("Participantes")],
  ];
  for (const [table, ids] of participantTables) {
    if (ids.length === 0) continue;
    const { data: winnerRows } = await supabase
      .from(table)
      .select("wheel_id")
      .in("wheel_id", ids)
      .eq("is_winner", true);
    for (const r of winnerRows ?? []) {
      winnerCounts.set(r.wheel_id, (winnerCounts.get(r.wheel_id) ?? 0) + 1);
    }
  }

  // El hash de la clave de kiosko no viaja al navegador: solo si existe.
  const wheels = (configs || []).map(({ kiosk_key_hash, ...cfg }) => ({
    ...cfg,
    has_kiosk_key: !!kiosk_key_hash,
    winners_count: winnerCounts.get(cfg.id) ?? 0,
    items: (items || []).filter((i) => i.wheel_id === cfg.id),
  }));

  return { data: wheels };
}

export const getWheels = withRole(4, withCompanyAccess(getWheelsInternal, 0));

/**
 * Cartones vendidos del evento: segmentos del modo 'Cartones'.
 */
async function getSoldCardsInternal(companyId: number, eventId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("cards")
    .select("card_number")
    .eq("company_id", companyId)
    .eq("event_id", eventId)
    .eq("card_status", "Vendido")
    .order("card_number");

  if (error) return { error: error.message };
  return { data: (data || []).map((c) => c.card_number) };
}

export const getSoldCards = withRole(4, withCompanyAccess(getSoldCardsInternal, 0));

/**
 * Historial de giros de una ruleta (o de todo el evento si wheelId es null).
 */
async function getWheelSpinsInternal(
  companyId: number,
  eventId: string,
  wheelId: number | null,
) {
  const supabase = createAdminClient();
  let query = supabase
    .from("wheel_spins")
    .select("*")
    .eq("company_id", companyId)
    .eq("event_id", eventId)
    .order("spun_at", { ascending: false })
    .limit(200);

  if (wheelId) query = query.eq("wheel_id", wheelId);

  const { data, error } = await query;
  if (error) return { error: error.message };
  return { data };
}

export const getWheelSpins = withRole(
  4,
  withCompanyAccess(getWheelSpinsInternal, 0),
);

// ============================================================================
// ADMIN — escritura
// ============================================================================

/**
 * Crea o actualiza una ruleta. Devuelve el id de la config guardada.
 */
async function saveWheelConfigInternal(payload: {
  id?: number;
  company_id: number;
  event_id: string;
  mode: string;
  wheel_name: string;
  time_rotation?: number;
  is_automatic_rotation?: boolean;
  automatic_timeout_rotation?: number;
  prizes_number?: number;
}) {
  const validation = wheelConfigSchema.safeParse(payload);
  if (!validation.success) {
    return {
      error:
        "Datos inválidos: " +
        validation.error.issues.map((e) => e.message).join(", "),
    };
  }
  const data = validation.data;
  const supabase = await createClient();

  // Premios no usa tómbola: time_rotation siempre 0
  const timeRotation =
    data.mode === "Premios" ? 0 : Math.max(0, data.time_rotation);

  const row = {
    company_id: data.company_id,
    event_id: data.event_id,
    mode: data.mode,
    wheel_name: sanitizeInput(data.wheel_name).trim(),
    time_rotation: timeRotation,
    is_automatic_rotation: data.is_automatic_rotation,
    automatic_timeout_rotation: data.automatic_timeout_rotation,
    prizes_number: data.prizes_number,
  };

  const { data: saved, error } = data.id
    ? await supabase
        .from("wheel_configs")
        .update(row)
        .eq("id", data.id)
        .eq("company_id", data.company_id)
        .select("id")
        .single()
    : await supabase
        .from("wheel_configs")
        .insert(row)
        .select("id")
        .single();

  if (error) {
    if (error.code === "23505") {
      return {
        error: `Ya existe una ruleta '${data.mode}' llamada '${data.wheel_name}' en este evento.`,
      };
    }
    return { error: error.message };
  }

  // Sincroniza la clave desnormalizada de los items existentes
  if (data.id) {
    await supabase
      .from("wheel_items")
      .update({
        event_id: data.event_id,
        mode: data.mode,
        wheel_name: row.wheel_name,
      })
      .eq("wheel_id", data.id);
  }

  revalidatePath("/admin/bingo");
  return { success: true, id: saved.id };
}

export const saveWheelConfig = withRole(
  4,
  withCompanyAccess(saveWheelConfigInternal, 0),
);

/**
 * Reemplaza los items de una ruleta (delete + insert) en una sola operación
 * lógica. Solo aplica a modos Premios y Participantes.
 */
async function saveWheelItemsInternal(
  companyId: number,
  wheelId: number,
  items: Array<{
    label: string;
    color?: string | null;
    quantity?: number;
    position?: number | null;
    is_active?: boolean;
    is_prize?: boolean;
  }>,
) {
  const supabase = await createClient();

  // Verifica que la ruleta existe y pertenece a la empresa
  const { data: cfg, error: cfgError } = await supabase
    .from("wheel_configs")
    .select("id, company_id, event_id, mode, wheel_name")
    .eq("id", wheelId)
    .eq("company_id", companyId)
    .single();

  if (cfgError || !cfg) return { error: "No se encontró la ruleta." };

  const validation = z.array(wheelItemSchema).max(200).safeParse(items);
  if (!validation.success) {
    return {
      error:
        "Datos inválidos: " +
        validation.error.issues.map((e) => e.message).join(", "),
    };
  }

  const { error: delError } = await supabase
    .from("wheel_items")
    .delete()
    .eq("wheel_id", wheelId)
    .eq("company_id", companyId);

  if (delError) return { error: delError.message };

  // En Premios los segmentos sin premio se reordenan intercalados en
  // huecos aleatorios del círculo (sin adyacentes); el position final
  // refleja ese orden para que la ruleta pública lo respete.
  const ordered =
    cfg.mode === "Premios"
      ? interleaveNoPrize(validation.data)
      : validation.data;

  if (ordered.length > 0) {
    const rows = ordered.map((item, idx) => ({
      wheel_id: wheelId,
      company_id: companyId,
      event_id: cfg.event_id,
      mode: cfg.mode,
      wheel_name: cfg.wheel_name,
      label: sanitizeInput(item.label).trim(),
      color: item.color ?? null,
      quantity: item.quantity ?? 1,
      initial_quantity: item.initial_quantity ?? item.quantity ?? 1,
      position: idx + 1,
      is_active: item.is_active ?? true,
      is_prize: item.is_prize ?? true,
    }));

    const { error: insError } = await supabase
      .from("wheel_items")
      .insert(rows);

    if (insError) return { error: insError.message };
  }

  revalidatePath("/admin/bingo");
  return { success: true };
}

export const saveWheelItems = withRole(
  4,
  withCompanyAccess(saveWheelItemsInternal, 0),
);

/**
 * Publica/despublica una ruleta para la página de proyección.
 *
 * Al PUBLICAR genera una clave de kiosko nueva (las estaciones /ruleta,
 * /tombola y /tombola/monitor la exigen para girar y ver ganadores). Se
 * guarda solo su hash y la clave en texto se devuelve UNA vez en
 * `kioskKey`: no se puede volver a consultar. Al despublicar se borra el
 * hash, de modo que una clave filtrada no sobrevive a la despublicación.
 */
async function toggleWheelPublishedInternal(
  companyId: number,
  wheelId: number,
  published: boolean,
) {
  const supabase = await createClient();
  const kioskKey = published ? generateKioskKey() : null;
  const { data, error } = await supabase
    .from("wheel_configs")
    .update({
      published,
      kiosk_key_hash: kioskKey ? hashKioskKey(kioskKey) : null,
    })
    .eq("id", wheelId)
    .eq("company_id", companyId)
    .select("id");

  if (error) return { error: error.message };
  if (!data || data.length === 0) return { error: "No se encontró la ruleta." };
  revalidatePath("/admin/bingo");
  revalidatePath("/ruleta");
  return { success: true, kioskKey };
}

export const toggleWheelPublished = withRole(
  4,
  withCompanyAccess(toggleWheelPublishedInternal, 0),
);

/**
 * Genera una clave de kiosko NUEVA para una ruleta ya publicada. La clave
 * anterior deja de funcionar de inmediato (las estaciones vuelven a
 * pedirla). Devuelve la clave en texto una sola vez.
 */
async function regenerateWheelKioskKeyInternal(
  companyId: number,
  wheelId: number,
) {
  const supabase = await createClient();
  const kioskKey = generateKioskKey();
  const { data, error } = await supabase
    .from("wheel_configs")
    .update({ kiosk_key_hash: hashKioskKey(kioskKey) })
    .eq("id", wheelId)
    .eq("company_id", companyId)
    .eq("published", true)
    .select("id");

  if (error) return { error: error.message };
  if (!data || data.length === 0) {
    return { error: "La ruleta no existe o no está publicada." };
  }
  return { success: true, kioskKey };
}

export const regenerateWheelKioskKey = withRole(
  4,
  withCompanyAccess(regenerateWheelKioskKeyInternal, 0),
);

/**
 * Elimina una ruleta y sus items (cascade) e historial de giros.
 */
async function deleteWheelConfigInternal(companyId: number, wheelId: number) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("wheel_configs")
    .delete()
    .eq("id", wheelId)
    .eq("company_id", companyId);

  if (error) return { error: error.message };
  revalidatePath("/admin/bingo");
  return { success: true };
}

export const deleteWheelConfig = withRole(
  4,
  withCompanyAccess(deleteWheelConfigInternal, 0),
);

// ============================================================================
// PÚBLICO — página /ruleta (proyección, sin login)
// ============================================================================

interface WheelSegment {
  itemId: number | null;
  label: string;
  color: string | null;
  cardNumber?: number;
  quantity?: number;
  /** false = segmento sin derecho a premio (modo Premios). */
  isPrize?: boolean;
}

/**
 * Construye los segmentos de una ruleta:
 * - Premios/Participantes: items activos (y con stock en Premios).
 * - Cartones: números de cards con card_status='Vendido'.
 */
async function buildSegments(
  supabase: SupabaseClient,
  cfg: { id: number; company_id: number; event_id: string; mode: string },
): Promise<WheelSegment[]> {
  if (cfg.mode === "Cartones") {
    const { data } = await supabase
      .from("cards")
      .select("card_number")
      .eq("company_id", cfg.company_id)
      .eq("event_id", cfg.event_id)
      .eq("card_status", "Vendido")
      .order("card_number");

    return (data || []).map((c: Pick<Tables<"cards">, "card_number">) => ({
      itemId: null,
      label: `#${c.card_number}`,
      color: null,
      cardNumber: c.card_number,
    }));
  }

  let query = supabase
    .from("wheel_items")
    .select("id, label, color, quantity, is_prize")
    .eq("wheel_id", cfg.id)
    .eq("is_active", true)
    .order("position", { ascending: true, nullsFirst: false })
    .order("id");

  // En Premios solo participan segmentos con stock > 0, más los
  // segmentos sin premio (is_prize=false), que no usan stock.
  if (cfg.mode === "Premios") {
    query = query.or("quantity.gt.0,is_prize.eq.false");
  }

  const { data } = await query;
  return (
    (data || []) as (Pick<
      Tables<"wheel_items">,
      "id" | "label" | "color" | "quantity" | "is_prize"
    > &
      Partial<Pick<Tables<"wheel_items">, "initial_quantity">>)[]
  ).map((i) => ({
    itemId: i.id,
    label: i.label,
    color: i.color,
    quantity: i.quantity,
    initial_quantity: i.initial_quantity,
    isPrize: i.is_prize !== false,
    weight: i.is_prize === false ? 1 : (i.quantity || 0),
  }));
}

/**
 * Devuelve las ruletas publicadas disponibles para proyectar.
 * Filtros opcionales por evento, tipo y nombre. Sin autenticación:
 * usa service role y solo expone configs con published = true.
 */
export async function getPublicWheels(filters?: {
  eventId?: string;
  mode?: string;
  wheelName?: string;
}) {
  const supabase = createAdminClient();
  let query = supabase
    .from("wheel_configs")
    .select("id, company_id, event_id, mode, wheel_name")
    .eq("published", true)
    .order("event_id")
    .order("mode")
    .order("wheel_name");

  if (filters?.eventId) query = query.eq("event_id", filters.eventId);
  if (filters?.mode) query = query.eq("mode", filters.mode);
  if (filters?.wheelName) query = query.eq("wheel_name", filters.wheelName);

  const { data, error } = await query;
  if (error) return { error: error.message };

  // Adjunta el nombre legible del evento para mostrarlo en /ruleta
  const wheels = data || [];
  const companyIds = [...new Set(wheels.map((w) => w.company_id))];
  const eventIds = [...new Set(wheels.map((w) => w.event_id))];

  let eventsMap = new Map<string, string>();
  if (companyIds.length > 0) {
    const { data: events } = await supabase
      .from("events")
      .select("company_id, event_id, event_name")
      .in("company_id", companyIds)
      .in("event_id", eventIds);

    eventsMap = new Map(
      (events || []).map((e: { company_id: number; event_id: string; event_name: string }) => [
        `${e.company_id}|${e.event_id}`,
        e.event_name,
      ]),
    );
  }

  return {
    data: wheels.map((w) => ({
      ...w,
      event_name: eventsMap.get(`${w.company_id}|${w.event_id}`) || w.event_id,
    })),
  };
}

/**
 * Devuelve la config y segmentos de una ruleta PUBLICADA para la página
 * de proyección. No expone datos internos (solo labels/colores/card_number).
 */
export async function getPublicWheelData(wheelId: number) {
  const supabase = createAdminClient();

  const { data: cfg, error } = await supabase
    .from("wheel_configs")
    .select("*")
    .eq("id", wheelId)
    .eq("published", true)
    .single();

  if (error || !cfg) return { error: "La ruleta no está disponible." };

  const [{ count: awardedPrizesCount }, segments] = await Promise.all([
    supabase
      .from("wheel_spins")
      .select("id", { count: "exact", head: true })
      .eq("wheel_id", wheelId)
      .not("prize_label", "is", null),
    buildSegments(supabase, cfg),
  ]);

  // El hash de la clave de kiosko nunca sale del servidor.
  const { kiosk_key_hash: _kioskKeyHash, ...publicConfig } = cfg;
  void _kioskKeyHash;
  return { data: { config: publicConfig, segments, spinsCount: awardedPrizesCount ?? 0 } };
}

/**
 * Gira la ruleta: selecciona el ganador en el servidor (randomInt criptográfico),
 * lo registra en wheel_spins y descuenta stock en modo Premios.
 * Solo opera sobre ruletas publicadas.
 */
export async function spinWheel(wheelId: number) {
  const supabase = createAdminClient();

  const { data: cfg, error } = await supabase
    .from("wheel_configs")
    .select("*")
    .eq("id", wheelId)
    .eq("published", true)
    .single();

  if (error || !cfg) return { error: "La ruleta no está disponible." };

  const prizesNumber = cfg.prizes_number ?? 0;
  const { count: awardedPrizesCount } = await supabase
    .from("wheel_spins")
    .select("id", { count: "exact", head: true })
    .eq("wheel_id", wheelId)
    .not("prize_label", "is", null);

  if (prizesNumber > 0 && (awardedPrizesCount ?? 0) >= prizesNumber) {
    return { error: `La ruleta ya completó los ${prizesNumber} premios configurados.` };
  }

  const segments = await buildSegments(supabase, cfg);
  if (segments.length === 0) {
    return { error: "La ruleta no tiene segmentos disponibles." };
  }

  // En Premios, si solo quedan segmentos sin derecho a premio el
  // sorteo terminó aunque no se haya alcanzado prizes_number.
  if (cfg.mode === "Premios" && segments.every((s) => s.isPrize === false)) {
    return {
      error: "Sorteo finalizado — ya no quedan premios en la ruleta.",
      finished: true,
    };
  }

  let winnerIndex = 0;
  if (cfg.mode === "Premios") {
    // Algoritmo de Suma Acumulada para probabilidad ponderada por stock.
    const weights = segments.map((s) =>
      s.isPrize === false ? 1 : (s.quantity || 0),
    );
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    if (totalWeight > 0) {
      let randomWeight = randomInt(0, totalWeight);
      for (let i = 0; i < weights.length; i++) {
        if (randomWeight < weights[i]) {
          winnerIndex = i;
          break;
        }
        randomWeight -= weights[i];
      }
    } else {
      winnerIndex = randomInt(0, segments.length);
    }
  } else {
    winnerIndex = randomInt(0, segments.length);
  }

  const winner = segments[winnerIndex];
  const spunAt = new Date().toISOString();

  // Determinar si el giro otorga un premio real. 
  // En modo Premios, depende de la bandera is_prize del segmento.
  // En otros modos (Cartones/Participantes), cada giro es un ganador.
  const isPrize = cfg.mode !== "Premios" || winner.isPrize !== false;
  const prizeLabel = isPrize ? winner.label : null;

  // Generar Hash de Verificación para auditoría reforzada (integridad).
  let salt: string;
  try {
    salt = requireWheelSalt();
  } catch (err) {
    if (err instanceof WheelSaltMissingError) return { error: err.message };
    throw err;
  }
  const hashData = `${cfg.id}|${winner.itemId}|${winner.label}|${winner.cardNumber}|${spunAt}|${salt}`;
  const verificationHash = createHash("sha256").update(hashData).digest("hex");

  // Auditoría primero: si el trigger de prizes_number rechaza un giro
  // concurrente, el stock del premio no se descuenta por error.
  const { error: auditError } = await supabase.from("wheel_spins").insert({
    wheel_id: cfg.id,
    company_id: cfg.company_id,
    event_id: cfg.event_id,
    mode: cfg.mode,
    wheel_name: cfg.wheel_name,
    item_id: winner.itemId,
    winner_label: winner.label,
    card_number: winner.cardNumber ?? null,
    prize_label: prizeLabel,
    spun_by: null, // giro público
    spun_at: spunAt,
    verification_hash: verificationHash,
  });

  if (auditError) return { error: auditError.message };

  // Descuenta stock en modo Premios (los segmentos sin premio no tienen stock)
  if (cfg.mode === "Premios" && winner.itemId && winner.isPrize !== false) {
    const { data: item } = await supabase
      .from("wheel_items")
      .select("quantity")
      .eq("id", winner.itemId)
      .single();

    if (item && item.quantity > 0) {
      await supabase
        .from("wheel_items")
        .update({ quantity: item.quantity - 1 })
        .eq("id", winner.itemId);
    }
  }

  return {
    success: true,
    winnerIndex,
    winnerLabel: winner.label,
    cardNumber: winner.cardNumber ?? null,
    segments, // Enviamos los segmentos usados para sincronizar al cliente
    spinsCount: isPrize ? (awardedPrizesCount ?? 0) + 1 : (awardedPrizesCount ?? 0),
    prizesNumber,
  };
}

// ============================================================================
// TÓMBOLA — wheel_participating_cards (modos Cartones y Participantes)
// La gestión admin (listar/cargar/quitar cartones) vive en
// /api/tombola/cards (Route Handler): las Server Actions re-renderizan
// /admin/bingo completo en cada respuesta y tardaban minutos.
// ============================================================================

/**
 * Datos públicos de una tómbola publicada:
 * - participantes: card_numbers aún no ganadores (para el tambor)
 * - winners: card_numbers ya sorteados (para la galería)
 * - config: id, wheel_name, event_name, time_rotation
 * Solo expone números de cartón — nunca datos internos.
 */
export async function getPublicTombolaData(wheelId: number) {
  const supabase = createAdminClient();

  const { data: cfg, error } = await supabase
    .from("wheel_configs")
    .select("*")
    .eq("id", wheelId)
    .eq("published", true)
    .single();

  if (error || !cfg) return { error: "La tómbola no está disponible." };
  if (cfg.mode === "Premios") {
    return { error: "Esta ruleta no es de tómbola." };
  }

  // Participantes lee los cartones auto-registrados en /registro;
  // Cartones usa la carga masiva de vendidos/donados.
  const table =
    cfg.mode === "Participantes"
      ? "wheels_presents_cards"
      : "wheel_participating_cards";

  const { data: cards, error: cardsError } = await supabase
    .from(table)
    .select("card_number, is_winner, updated_at, won_at")
    .eq("wheel_id", cfg.id);

  if (cardsError) return { error: cardsError.message };

  // Nombre legible del evento para el encabezado
  const { data: evt } = await supabase
    .from("events")
    .select("event_name")
    .eq("company_id", cfg.company_id)
    .eq("event_id", cfg.event_id)
    .single();

  const list = (cards || []) as {
    card_number: number;
    is_winner: boolean;
    updated_at: string;
    won_at: string | null;
  }[];

  // Participantes por número; ganadores por orden de sorteo.
  // won_at = momento del giro (updated_at puede cambiar al registrar
  // los datos del ganador por el trigger set_timestamps).
  const drawTime = (c: { won_at: string | null; updated_at: string }) =>
    new Date(c.won_at ?? c.updated_at).getTime();

  const participants = list
    .filter((c) => !c.is_winner)
    .sort((a, b) => a.card_number - b.card_number)
    .map((c) => c.card_number);
  const winners = list
    .filter((c) => c.is_winner)
    .sort((a, b) => drawTime(a) - drawTime(b))
    .map((c) => c.card_number);

  return {
    data: {
      config: {
        id: cfg.id,
        wheel_name: cfg.wheel_name,
        event_id: cfg.event_id,
        event_name: evt?.event_name || cfg.event_id,
        mode: cfg.mode,
        time_rotation: cfg.time_rotation || 5,
        is_automatic_rotation: cfg.is_automatic_rotation ?? false,
        automatic_timeout_rotation: cfg.automatic_timeout_rotation ?? 5,
        prizes_number: cfg.prizes_number ?? 0,
      },
      participants,
      winners,
    },
  };
}
