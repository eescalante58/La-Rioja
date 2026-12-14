import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { randomInt } from "node:crypto";
import {
  checkPrizeLimit,
  countTableWinners,
  drawErrorResponse,
  openDraw,
  parseWheelId,
  recordSpin,
} from "@/lib/draw-core";

interface ParticipatingCard {
  id: number;
  card_number: number;
}

/**
 * POST /api/tombola/spin?id=<wheel_id>
 *
 * Sorteo de tómbola con latencia cero para eventos en vivo:
 * 1. Lee los cartones participantes (is_winner = false) de la ruleta publicada.
 * 2. Elige ganador con randomInt criptográfico en el servidor.
 * 3. Marca is_winner = true de forma ATÓMICA (WHERE is_winner = false):
 *    si dos operadores giran a la vez, solo uno gana ese cartón.
 * 4. Audita en wheel_spins (misma tabla que la ruleta).
 */
export async function POST(request: NextRequest) {
  const parsed = parseWheelId(request, "ID de tómbola requerido");
  if (!parsed.ok) return parsed.response;

  const supabase = createAdminClient();

  try {
    // 1. Config de la ruleta (debe estar publicada y ser de tómbola), clave
    // de kiosko y WHEEL_SALT (lógica común en draw-core). WHEEL_SALT se exige
    // antes de marcar ganador: así un fallo de configuración no deja un
    // cartón sorteado sin auditoría.
    const draw = await openDraw(request, supabase, parsed.wheelId, {
      notFoundMessage: "La tómbola no está disponible o no está publicada.",
      precheck: (cfg) =>
        cfg.mode === "Premios"
          ? NextResponse.json(
              { success: false, error: "Esta ruleta no es de tómbola." },
              { status: 400 },
            )
          : null,
    });
    if (!draw.ok) return draw.response;
    const { cfg, salt } = draw;

    // Participantes sortea los cartones auto-registrados por los asistentes
    // en /registro; Cartones usa la carga masiva de vendidos/donados.
    const table =
      cfg.mode === "Participantes"
        ? "wheels_presents_cards"
        : "wheel_participating_cards";

    const prizesNumber = cfg.prizes_number ?? 0;
    const winnerCount = await countTableWinners(supabase, table, cfg.id);

    const limitReached = checkPrizeLimit(cfg, winnerCount, {
      message: (n) => `La tómbola ya completó los ${n} premios configurados.`,
      deliveredKey: "winnerCount",
    });
    if (limitReached) return limitReached;

    // 2. Cartones aún no ganadores
    const { data: participants, error: partError } = await supabase
      .from(table)
      .select("id, card_number")
      .eq("wheel_id", cfg.id)
      .eq("is_winner", false)
      .order("card_number");

    if (partError) throw partError;
    if (!participants || participants.length === 0) {
      return NextResponse.json(
        { success: false, error: "No hay cartones participantes disponibles." },
        { status: 400 },
      );
    }

    // 3. Ganador aleatorio seguro (servidor)
    const winner =
      (participants as ParticipatingCard[])[
        randomInt(0, participants.length)
      ];

    // 4. Marcado atómico: solo si sigue sin ser ganador (anti doble-giro).
    // won_at fija el orden de sorteo (updated_at lo mueve set_timestamps
    // al registrar datos del ganador). Fallback sin won_at por si la
    // migración 20261004000000 aún no se aplicó en producción.
    let { data: marked, error: markError } = await supabase
      .from(table)
      .update({ is_winner: true, won_at: new Date().toISOString() })
      .eq("id", winner.id)
      .eq("is_winner", false)
      .select("id");

    if (markError) {
      const fallback = await supabase
        .from(table)
        .update({ is_winner: true })
        .eq("id", winner.id)
        .eq("is_winner", false)
        .select("id");
      marked = fallback.data;
      markError = fallback.error;
    }

    if (markError?.code === "23514") {
      return NextResponse.json(
        {
          success: false,
          finished: true,
          error: markError.message,
          winnerCount: prizesNumber,
          prizesNumber,
        },
        { status: 400 },
      );
    }
    if (markError) throw markError;
    if (!marked || marked.length === 0) {
      // Otro proceso lo ganó primero: reintentar una vez
      return NextResponse.json(
        { success: false, error: "El cartón ya fue sorteado. Intenta de nuevo.", retry: true },
        { status: 409 },
      );
    }

    // 5. Auditoría (mismo esquema que wheel_spins de la ruleta; firma en draw-core)
    const { error: auditError } = await recordSpin(supabase, cfg, salt, {
      itemId: null,
      winnerLabel: `Cartón #${winner.card_number}`,
      cardNumber: winner.card_number,
      prizeLabel: null,
    });

    if (auditError) {
      // El ganador ya quedó marcado y validado por el trigger de tómbola;
      // se reporta el problema sin intentar revertir el sorteo.
      console.error("Error auditando giro de tómbola:", auditError);
    }

    return NextResponse.json({
      success: true,
      winnerCardNumber: winner.card_number,
      remainingCount: participants.length - 1,
      winnerCount: winnerCount + 1,
      prizesNumber,
    });
  } catch (err: unknown) {
    return drawErrorResponse(err, "Error spinning tombola in API:");
  }
}
