"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Dices, Trophy, RotateCw, Maximize, Minimize, Volume2, VolumeX, RotateCcw } from "lucide-react";
import confetti from "canvas-confetti";
import { callAction } from "@/lib/action-client";
import KioskKeyPrompt from "@/components/kiosk/KioskKeyPrompt";
import {
  clearKioskKey,
  getStoredKioskKey,
  isKioskAuthError,
  kioskHeaders,
  storeKioskKey,
} from "@/lib/kiosk-key-client";

interface Segment {
  itemId: number | null;
  label: string;
  color: string | null;
  quantity?: number;
  cardNumber?: number;
  /** false = segmento sin derecho a premio (modo Premios). */
  isPrize?: boolean;
}

interface WheelSummary {
  id: number;
  company_id: number;
  event_id: string;
  event_name?: string;
  mode: string;
  wheel_name: string;
}

/** Config pública de la ruleta devuelta por getPublicWheelData. */
interface WheelConfig {
  id: number;
  mode: string;
  wheel_name: string;
  is_automatic_rotation?: boolean;
  automatic_timeout_rotation?: number;
  prizes_number?: number;
}

/** Respuesta de la acción pública `bingo.getPublicWheelData`. */
interface PublicWheelData {
  data?: {
    config: WheelConfig;
    segments: Segment[];
    spinsCount?: number;
  };
}

/** Respuesta del endpoint POST /api/wheel/spin. */
interface SpinResult {
  success: boolean;
  error?: string;
  finished?: boolean;
  winnerIndex: number;
  winnerLabel: string;
  cardNumber: number | null;
  itemId?: number | null;
  segments: Segment[];
  spinsCount?: number;
  prizesNumber?: number;
}

/** Paleta institucional para segmentos sin color propio. */
const PALETTE = [
  "#012060",
  "#1E9922",
  "#F0B429",
  "#C81E1E",
  "#2563EB",
  "#0E7490",
  "#7C3AED",
];

const CX = 250;
const CY = 250;
const R = 240;

/** 
 * Audio Pool for Ticks to ensure low latency and overlapping sounds.
 */
const TICK_POOL_SIZE = 8;
let tickPool: HTMLAudioElement[] = [];
let currentTickIndex = 0;

if (typeof window !== "undefined") {
  tickPool = Array.from({ length: TICK_POOL_SIZE }).map(() => {
    const audio = new Audio("/sounds/tick.wav");
    audio.volume = 0.5;
    return audio;
  });
}

const playTick = () => {
  if (tickPool.length === 0) return;
  const audio = tickPool[currentTickIndex];
  audio.currentTime = 0;
  audio.play().catch(() => {});
  currentTickIndex = (currentTickIndex + 1) % TICK_POOL_SIZE;
};

function polar(angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + radius * Math.cos(rad), y: CY + radius * Math.sin(rad) };
}

function segmentPath(index: number, total: number) {
  const a0 = (index * 360) / total;
  const a1 = ((index + 1) * 360) / total;
  const p0 = polar(a0, R);
  const p1 = polar(a1, R);
  const largeArc = a1 - a0 > 180 ? 1 : 0;
  return `M ${CX} ${CY} L ${p0.x} ${p0.y} A ${R} ${R} 0 ${largeArc} 1 ${p1.x} ${p1.y} Z`;
}

/**
 * Ruleta de sorteo proyectable.
 *
 * El ganador se decide en el servidor (`POST /api/wheel/spin` registra el resultado en
 * wheel_spins); el cliente solo anima la rueda hasta el índice devuelto,
 * por lo que el sorteo no es manipulable desde el navegador.
 *
 * El puntero está fijo en la parte superior (270° en coordenadas SVG).
 */
export default function WheelOfFortune({ wheels }: { wheels: WheelSummary[] }) {
  const [selectedWheel, setSelectedWheel] = useState<WheelSummary | null>(
    wheels.length === 1 ? wheels[0] : null,
  );
  /** Diálogo de clave de kiosko (se pide una vez y se guarda en el navegador). */
  const [kioskPrompt, setKioskPrompt] = useState<{ error?: string } | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [wheelConfig, setWheelConfig] = useState<WheelConfig | null>(null);
  const [spinsCount, setSpinsCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);
  const [winnerData, setWinnerData] = useState<SpinResult | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);
  /** El operador inició el ciclo automático. */
  const [autoRunning, setAutoRunning] = useState(false);

  const wheelGroupRef = useRef<SVGGElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const lastTickSegment = useRef<number>(-1);
  const suspenseAudio = useRef<HTMLAudioElement | null>(null);
  const winAudio = useRef<HTMLAudioElement | null>(null);
  const confettiInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  // Initialize sounds
  useEffect(() => {
    suspenseAudio.current = new Audio("/sounds/suspense.wav");
    winAudio.current = new Audio("/sounds/win.wav");
    suspenseAudio.current.load();
    winAudio.current.load();
  }, []);

  useEffect(() => {
    if (suspenseAudio.current) suspenseAudio.current.muted = isMuted;
    if (winAudio.current) winAudio.current.muted = isMuted;
    tickPool.forEach(a => a.muted = isMuted);
  }, [isMuted]);

  // Sincronizar estado de fullscreen con el navegador
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    if (!selectedWheel) return;
    setLoading(true);
    setSegments([]);
    setWheelConfig(null);
    setSpinsCount(0);
    setWinner(null);
    setRotation(0);
    setAutoRunning(false);
    callAction<PublicWheelData>("bingo.getPublicWheelData", [
      selectedWheel.id,
    ]).then((res) => {
      if (res?.data) {
        setWheelConfig(res.data.config);
        setSegments(res.data.segments);
        setSpinsCount(res.data.spinsCount ?? 0);
      }
      setLoading(false);
    });
  }, [selectedWheel]);

  const stopConfetti = useCallback(() => {
    if (confettiInterval.current) {
      clearInterval(confettiInterval.current);
      confettiInterval.current = null;
    }
  }, []);

  /**
   * Confeti continuo: lluvia constante de doble cañón mientras el anuncio
   * del ganador permanezca abierto. Se detiene al presionar "Continuar".
   */
  const fireWinningConfetti = useCallback(() => {
    stopConfetti();
    const defaults = { startVelocity: 35, spread: 360, ticks: 60, zIndex: 100 };
    const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

    confettiInterval.current = setInterval(() => {
      // Left Cannon
      confetti({
        ...defaults,
        particleCount: 25,
        origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
        colors: ['#012060', '#F0B429', '#ffffff']
      });
      // Right Cannon
      confetti({
        ...defaults,
        particleCount: 25,
        origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
        colors: ['#1E9922', '#F0B429', '#ffffff']
      });
    }, 250);
  }, [stopConfetti]);

  // Limpieza del confeti al desmontar el componente
  useEffect(() => stopConfetti, [stopConfetti]);

  const playTickAndShake = useCallback(() => {
    if (!isMuted) playTick();

    if (pointerRef.current) {
      pointerRef.current.classList.remove("animate-pointer-hit");
      void pointerRef.current.offsetWidth; // Force reflow
      pointerRef.current.classList.add("animate-pointer-hit");
    }
  }, [isMuted]);

  const startTickTracker = useCallback((numSegments: number) => {
    const degPerSeg = 360 / numSegments;
    
    const track = () => {
      if (!wheelGroupRef.current) return;

      const style = window.getComputedStyle(wheelGroupRef.current);
      const transform = style.transform;
      
      if (transform && transform !== 'none') {
        const values = transform.split('(')[1].split(')')[0].split(',');
        const a = parseFloat(values[0]);
        const b = parseFloat(values[1]);
        let angle = (Math.atan2(b, a) * (180 / Math.PI));
        
        // Normalize angle to [0, 360)
        angle = (angle + 360) % 360;

        // Pointer is at 90 degrees (right)
        const currentSegment = Math.floor(((90 - angle + 360) % 360) / degPerSeg);

        if (currentSegment !== lastTickSegment.current) {
          playTickAndShake();
          lastTickSegment.current = currentSegment;
        }
      }

      if (spinningRef.current) {
        requestAnimationFrame(track);
      }
    };

    requestAnimationFrame(track);
  }, [playTickAndShake]);

  // Use a ref for spinning to be used inside requestAnimationFrame without closing over stale state
  const spinningRef = useRef(spinning);
  const segmentsRef = useRef<Segment[]>([]);
  useEffect(() => {
    spinningRef.current = spinning;
  }, [spinning]);
  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  const prizesNumber = wheelConfig?.prizes_number ?? winnerData?.prizesNumber ?? 0;
  /**
   * Solo quedan segmentos sin derecho a premio: el sorteo terminó aunque
   * no se haya alcanzado el prizes_number configurado.
   */
  const onlyNoPrizeLeft =
    selectedWheel?.mode === "Premios" &&
    segments.length > 0 &&
    segments.every((s) => s.isPrize === false);
  const prizeLimitReached =
    (prizesNumber > 0 && spinsCount >= prizesNumber) || onlyNoPrizeLeft;
  const isAutomaticRotation = wheelConfig?.is_automatic_rotation ?? false;
  const automaticTimeout = Math.max(0, wheelConfig?.automatic_timeout_rotation ?? 5);

  /**
   * Ejecuta un giro real en el servidor. No depende del estado visual del
   * anuncio: el modo automático puede cerrarlo y llamar aquí directamente.
   */
  const runSpin = useCallback(async () => {
    const currentSegments = segmentsRef.current;
    if (spinning || !selectedWheel || currentSegments.length === 0 || prizeLimitReached) return;

    // Sin clave de kiosko guardada: pedirla antes de arrancar la animación.
    if (!getStoredKioskKey(selectedWheel.id)) {
      setAutoRunning(false);
      setKioskPrompt({});
      return;
    }

    setWinner(null);
    setWinnerData(null);
    setSpinning(true);
    lastTickSegment.current = -1;

    // 1. Instant Start Feedback
    if (suspenseAudio.current) {
      suspenseAudio.current.currentTime = 0;
      suspenseAudio.current.play().catch(() => {});
    }

    // Start with a large rotation immediately
    const startRotation = rotation + 1800; // 5 quick turns
    setRotation(startRotation);

    // Start audio tick tracking
    startTickTracker(currentSegments.length);

    try {
      // 2. Ultra-fast API call (Route Handler)
      const res = await fetch(`/api/wheel/spin?id=${selectedWheel.id}`, {
        method: 'POST',
        headers: kioskHeaders(selectedWheel.id),
      });
      const result = await res.json();

      if (!result?.success) {
        if (isKioskAuthError(result)) {
          // Clave rechazada (o cambiada): se olvida y se pide de nuevo.
          clearKioskKey(selectedWheel.id);
          setSpinning(false);
          setAutoRunning(false);
          if (suspenseAudio.current) suspenseAudio.current.pause();
          setKioskPrompt({ error: result.error });
          return;
        }
        if (result?.finished) {
          setSpinsCount(result.spinsCount ?? prizesNumber);
          setSpinning(false);
          if (suspenseAudio.current) suspenseAudio.current.pause();
          alert("Límite de premios alcanzado. El sorteo ha finalizado.");
          return;
        }
        throw new Error(result?.error || "Error en el sorteo");
      }

      // NO actualizamos segments aquí para evitar que la ruleta cambie visualmente mientras gira.
      // En su lugar, buscamos dónde está el ganador en los segmentos ACTUALES que ve el público.
      const currentWinnerIndex = currentSegments.findIndex(s =>
        (result.itemId && s.itemId === result.itemId) || s.label === result.winnerLabel
      );

      // Si por alguna razón el premio no está en la ruleta actual (ej. se borró justo antes),
      // usamos el índice que mandó el servidor como fallback.
      const finalWinnerIndex = currentWinnerIndex !== -1 ? currentWinnerIndex : result.winnerIndex;

      const segDeg = 360 / currentSegments.length;
      const winnerCenter = (finalWinnerIndex + 0.5) * segDeg;

      // Pointer is at 90deg (right)
      const targetMod = (90 - winnerCenter + 360) % 360;
      const extraSpins = 6;
      const finalAbsolute = startRotation + (extraSpins * 360) + ((targetMod - (startRotation % 360) + 360) % 360);

      // Update to final absolute rotation
      setRotation(finalAbsolute);
      setWinnerData(result);
      setSpinsCount((prev) => result.spinsCount ?? prev + 1);

    } catch (error: unknown) {
      console.error("Error spinning wheel:", error);
      alert(error instanceof Error ? error.message : "Error al girar la ruleta.");
      setSpinning(false);
      if (suspenseAudio.current) {
        suspenseAudio.current.pause();
      }
    }
  }, [spinning, selectedWheel, rotation, prizeLimitReached, prizesNumber, startTickTracker]);

  const runSpinRef = useRef(runSpin);
  useEffect(() => {
    runSpinRef.current = runSpin;
  }, [runSpin]);

  /** Giro manual: solo disponible cuando la ruleta no está en modo automático. */
  const handleSpin = useCallback(() => {
    if (isAutomaticRotation || winner || prizeLimitReached) return;
    void runSpin();
  }, [isAutomaticRotation, winner, prizeLimitReached, runSpin]);

  /**
   * Cierra el anuncio del ganador y aplica el stock devuelto por el servidor.
   * El modo automático también lo usa para encadenar el siguiente giro.
   */
  const handleContinue = useCallback(() => {
    setWinner(null);
    stopConfetti();
    if (winAudio.current) {
      winAudio.current.pause();
      winAudio.current.currentTime = 0;
    }
    // AHORA SÍ: Actualizamos la ruleta con los nuevos stocks (o quitamos los de stock 0)
    if (winnerData?.segments) {
      const nextSegments = (winnerData.segments as Segment[]).filter((s) =>
        selectedWheel?.mode !== "Premios" ||
        s.isPrize === false ||
        s.quantity === undefined ||
        s.quantity > 0
      );
      segmentsRef.current = nextSegments;
      setSegments(nextSegments);
    }
  }, [winnerData, selectedWheel?.mode, stopConfetti]);

  /**
   * Inicia el modo automático con un giro inmediato; los giros siguientes
   * esperan automatic_timeout_rotation segundos.
   */
  const handleStartAutomatic = useCallback(() => {
    setAutoRunning(true);
    if (winner) handleContinue();
    void runSpin();
  }, [winner, handleContinue, runSpin]);

  // Detiene el estado operativo cuando ya no hay giros disponibles.
  useEffect(() => {
    if (prizeLimitReached || segments.length === 0) {
      setTimeout(() => setAutoRunning(false), 0);
    }
  }, [prizeLimitReached, segments.length]);

  // Programa el siguiente giro cuando la ruleta está en modo automático.
  // Si hay un anuncio abierto, primero lo cierra y luego dispara el giro.
  useEffect(() => {
    if (
      !isAutomaticRotation ||
      !autoRunning ||
      !selectedWheel ||
      loading ||
      spinning ||
      prizeLimitReached ||
      segments.length === 0
    ) {
      setAutoCountdown(null);
      return;
    }

    const startedAt = Date.now();
    setAutoCountdown(automaticTimeout);
    const countdown = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setAutoCountdown(Math.max(0, automaticTimeout - elapsed));
    }, 250);

    const timer = window.setTimeout(() => {
      if (winner) handleContinue();
      // Un tick adicional permite aplicar los segmentos actualizados antes
      // de pedir el siguiente ganador al servidor.
      window.setTimeout(() => void runSpinRef.current(), 0);
    }, automaticTimeout * 1000);

    return () => {
      window.clearInterval(countdown);
      window.clearTimeout(timer);
      setAutoCountdown(null);
    };
  }, [
    isAutomaticRotation,
    autoRunning,
    selectedWheel,
    loading,
    spinning,
    winner,
    prizeLimitReached,
    segments.length,
    automaticTimeout,
    handleContinue,
  ]);

  const handleTransitionEnd = () => {
    if (spinning && winnerData) {
      setWinner(winnerData.winnerLabel);
      fireWinningConfetti();
      if (winAudio.current) {
        winAudio.current.currentTime = 0;
        winAudio.current.play().catch(() => {});
      }
      if (suspenseAudio.current) {
        suspenseAudio.current.pause();
      }
      // Small delay to let the UI settle
      setTimeout(() => setSpinning(false), 200);
    }
  };

  const fontSize = useMemo(() => {
    const n = segments.length;
    if (n <= 8) return 15;
    if (n <= 16) return 11;
    if (n <= 30) return 9;
    if (n <= 60) return 7;
    return 6;
  }, [segments.length]);

  // Selector cuando hay varias ruletas publicadas
  if (!selectedWheel) {
    return (
      <div className="flex flex-col items-center gap-6 py-20">
        <Dices size={56} className="text-larioja-amarillo" />
        <h2 className="font-montserrat text-2xl font-black uppercase tracking-wider text-white">
          Selecciona una Ruleta
        </h2>
        <div className="flex flex-wrap justify-center gap-4 max-w-3xl">
          {wheels.map((w) => (
            <button
              key={w.id}
              onClick={() => setSelectedWheel(w)}
              className="rounded-2xl border-2 border-larioja-amarillo/60 bg-white/5 px-8 py-5 text-left backdrop-blur transition-all hover:scale-105 hover:border-larioja-amarillo hover:bg-white/10"
            >
              <p className="font-montserrat text-xs font-bold uppercase tracking-widest text-larioja-amarillo">
                {w.mode}
              </p>
              <p className="mt-1 text-lg font-bold text-white">{w.wheel_name}</p>
              <p className="text-xs text-white/50">Evento {w.event_id}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 relative w-full max-w-[1600px] mx-auto px-4">
      {kioskPrompt && selectedWheel && (
        <KioskKeyPrompt
          wheelName={selectedWheel.wheel_name}
          error={kioskPrompt.error}
          onSubmit={(key) => {
            storeKioskKey(selectedWheel.id, key);
            setKioskPrompt(null);
          }}
          onCancel={() => setKioskPrompt(null)}
        />
      )}
      {/* Styles for animations */}
      <style jsx global>{`
        @keyframes pointer-hit {
          0% { transform: translateY(-50%) translateX(50%) rotate(0deg); }
          20% { transform: translateY(-50%) translateX(50%) rotate(-20deg); }
          100% { transform: translateY(-50%) translateX(50%) rotate(0deg); }
        }
        .animate-pointer-hit {
          animation: pointer-hit 0.1s ease-out;
        }
      `}</style>

      {/* Botones de Control flotantes */}
      <div className="fixed top-24 right-6 z-[120] flex flex-col gap-3">
        <button
          onClick={() => window.location.reload()}
          className="p-3 rounded-full bg-white/10 text-white/60 hover:text-white hover:bg-white/20 transition-all backdrop-blur-md border border-white/10 shadow-xl"
          title="Refrescar pantalla (F5)"
        >
          <RotateCcw size={24} />
        </button>
        <button
          onClick={() => setIsMuted(!isMuted)}
          className="p-3 rounded-full bg-white/10 text-white/60 hover:text-white hover:bg-white/20 transition-all backdrop-blur-md border border-white/10 shadow-xl"
          title={isMuted ? "Activar sonido" : "Silenciar"}
        >
          {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
        </button>
        <button
          onClick={toggleFullscreen}
          className="p-3 rounded-full bg-white/10 text-white/60 hover:text-white hover:bg-white/20 transition-all backdrop-blur-md border border-white/10 shadow-xl"
          title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
        >
          {isFullscreen ? <Minimize size={24} /> : <Maximize size={24} />}
        </button>
      </div>

      {/* Encabezado de la ruleta */}
      <div className="text-center w-full">
        <p className="font-montserrat text-lg font-bold uppercase tracking-[0.3em] text-larioja-amarillo">
          {selectedWheel.event_name || selectedWheel.event_id}
        </p>
        <h2 className="mt-0 font-montserrat text-lg font-black uppercase tracking-wide text-white md:text-2xl">
          {selectedWheel.wheel_name}
        </h2>
        {selectedWheel.mode === "Premios" && segments.length > 0 && (
          <p className="mt-1 font-montserrat text-sm font-bold uppercase tracking-widest text-white/70">
            Total de premios:{" "}
            <span className="text-larioja-amarillo">
              {/* Solo stock real: los segmentos "sin premio" no suman */}
              {segments.reduce(
                (sum, s) => sum + (s.isPrize === false ? 0 : (s.quantity ?? 0)),
                0,
              )}
            </span>
          </p>
        )}
        {prizesNumber > 0 && (
          <p className="mt-1 font-montserrat text-xs font-bold uppercase tracking-widest text-white/60">
            {prizeLimitReached ? (
              <span className="bg-red-600 text-white px-2 py-0.5 rounded mr-2 animate-pulse">
                Sorteo Finalizado
              </span>
            ) : (
              "Premios sorteados: "
            )}
            <span className={prizeLimitReached ? "text-white" : "text-larioja-amarillo"}>
              {Math.min(spinsCount, prizesNumber)} de {prizesNumber}
            </span>
            {isAutomaticRotation && " · Giro automático"}
          </p>
        )}
        {wheels.length > 1 && (
          <button
            onClick={() => setSelectedWheel(null)}
            className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/40 underline underline-offset-4 hover:text-white"
          >
            Cambiar de ruleta
          </button>
        )}
      </div>

      {/* Contenedor Principal: Rueda + Ganador lado a lado */}
      <div className="flex flex-col lg:flex-row items-center justify-center gap-12 lg:gap-20 w-full">
        {/* Rueda + botón de giro */}
        <div className="flex flex-col items-center gap-5 shrink-0">
          <div
            className={`relative ${!isAutomaticRotation && !spinning && !loading && !winner && !prizeLimitReached && segments.length > 0 ? "cursor-pointer" : ""}`}
            onClick={handleSpin}
          >
          {/* Puntero 3D a la DERECHA - Clickable */}
          <div 
            ref={pointerRef}
            className={`absolute right-0 top-1/2 z-20 -translate-y-1/2 translate-x-1/2 drop-shadow-2xl transition-all ${
              (spinning || !!winner) ? "opacity-90 scale-100" : "hover:scale-110 active:scale-95 cursor-pointer"
            }`}
            style={{ transformOrigin: 'left center' }}
            title={winner ? "Presiona Continuar para seguir" : "¡Haz clic para girar!"}
          >
            <svg width="70" height="70" viewBox="0 0 70 70">
              <defs>
                <linearGradient id="pointerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFFF00" />
                  <stop offset="100%" stopColor="#F0B429" />
                </linearGradient>
                <filter id="shadow3d" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" />
                  <feOffset dx="1" dy="2" result="offsetblur" />
                  <feComponentTransfer>
                    <feFuncA type="linear" slope="0.7" />
                  </feComponentTransfer>
                  <feMerge>
                    <feMergeNode />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <path 
                d="M 10 35 L 60 10 L 45 35 L 60 60 Z" 
                fill="url(#pointerGrad)" 
                stroke="#B48900" 
                strokeWidth="2"
                filter="url(#shadow3d)"
              />
              <path d="M 10 35 L 60 10 L 55 15 L 20 35 Z" fill="rgba(255,255,255,0.5)" />
              <path d="M 10 35 L 60 60 L 55 55 L 20 35 Z" fill="rgba(0,0,0,0.1)" />
            </svg>
          </div>

          {(loading && segments.length === 0) ? (
            <div className="flex h-[340px] w-[340px] items-center justify-center md:h-[640px] md:w-[640px] xl:h-[720px] xl:w-[720px]">
              <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-larioja-amarillo" />
            </div>
          ) : segments.length === 0 ? (
            <div className="flex h-[340px] w-[340px] flex-col items-center justify-center gap-3 md:h-[640px] md:w-[640px] xl:h-[720px] xl:w-[720px]">
              <Dices size={48} className="text-white/30" />
              <p className="max-w-xs text-center text-sm text-white/60">
                No existen premios para esta Ruleta
              </p>
            </div>
          ) : (
            <svg
              viewBox="0 0 500 500"
              className={`h-[340px] w-[340px] drop-shadow-2xl md:h-[640px] md:w-[640px] xl:h-[720px] xl:w-[720px] transition-transform duration-1000 ${spinning ? 'scale-105' : 'scale-100'}`}
            >
              {spinning && (
                <defs>
                  <filter id="glow">
                    <feGaussianBlur stdDeviation="3.5" result="coloredBlur"/>
                    <feMerge>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                </defs>
              )}
              <g
                ref={wheelGroupRef}
                onTransitionEnd={handleTransitionEnd}
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transformOrigin: `${CX}px ${CY}px`,
                  willChange: 'transform',
                  transition: spinning
                    ? "transform 6s cubic-bezier(0.15, 0, 0.15, 1)"
                    : "transform 0.5s ease-out",
                }}
              >
                {segments.map((seg, i) => {
                  const mid = ((i + 0.5) * 360) / segments.length;
                  const textRadius = R * 0.9;
                  const tp = polar(mid, textRadius);
                  const fill = seg.color || PALETTE[i % PALETTE.length];
                  const lines = seg.label.split("\n");
                  
                  // Rotación radial: mid - 90 orienta el texto hacia el centro
                  // Si el segmento está en el lado izquierdo (90-270), giramos 180 para legibilidad
                  const textRotation = (mid > 90 && mid < 270) ? mid + 90 : mid - 90;
                  const isLeftSide = mid > 90 && mid < 270;

                  return (
                    <g key={i}>
                      <path
                        d={segmentPath(i, segments.length)}
                        fill={fill}
                        stroke="#ffffff"
                        strokeWidth={segments.length > 30 ? 0.5 : 1.5}
                      />
                      <text
                        x={tp.x}
                        y={tp.y}
                        fill="#ffffff"
                        fontSize={fontSize}
                        fontWeight={800}
                        fontFamily="Montserrat, sans-serif"
                        textAnchor={isLeftSide ? "start" : "end"}
                        dominantBaseline="middle"
                        transform={`rotate(${textRotation} ${tp.x} ${tp.y})`}
                      >
                        {lines.map((line, lineIdx) => (
                          <tspan
                            key={lineIdx}
                            x={tp.x}
                            dy={lineIdx === 0 ? `-${(lines.length - 1) * 0.6}em` : "1.2em"}
                          >
                            {line}
                          </tspan>
                        ))}
                        {selectedWheel.mode === "Premios" && seg.isPrize !== false && seg.quantity !== undefined && (
                          <tspan
                            x={tp.x}
                            dy="1.4em"
                            fontSize={Math.max(fontSize - 4, 8)}
                            fontWeight={800}
                            fill="rgba(255,255,255,0.9)"
                          >
                            (Stock: {seg.quantity})
                          </tspan>
                        )}
                      </text>
                    </g>
                  );
                })}
              </g>

              <circle cx={CX} cy={CY} r={R} fill="none" stroke="#ffffff" strokeWidth={4} />
              <circle cx={CX} cy={CY} r={62} fill="#ffffff" stroke="#eeeeee" strokeWidth="1" />
              {/* Logo central: enlace a la consola admin (acceso rápido
                  del operador desde la pantalla de proyección) */}
              <a href="/admin/bingo">
                <image href="/logo.svg" x={CX - 45} y={CY - 34} width={90} height={68} preserveAspectRatio="xMidYMid meet" />
              </a>
            </svg>
          )}
          </div>

          {isAutomaticRotation ? (
            <div className="flex flex-col items-center gap-3">
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={handleStartAutomatic}
                  disabled={autoRunning || spinning || loading || prizeLimitReached || segments.length === 0}
                  className={`rounded-full px-8 py-3 font-montserrat text-xs font-bold uppercase tracking-[0.18em] transition-all shadow-xl ${
                    autoRunning || spinning || loading || prizeLimitReached || segments.length === 0
                      ? "bg-white/10 text-white/30 cursor-not-allowed"
                      : "bg-larioja-verde text-white hover:scale-105 active:scale-95"
                  }`}
                >
                  Iniciar Juego
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRunning(false)}
                  disabled={!autoRunning}
                  title="Suspende el ciclo automático al finalizar el giro actual"
                  className={`rounded-full px-8 py-3 font-montserrat text-xs font-bold uppercase tracking-[0.18em] transition-all shadow-xl ${
                    !autoRunning
                      ? "bg-white/10 text-white/30 cursor-not-allowed"
                      : "bg-white text-larioja-azul hover:scale-105 active:scale-95"
                  }`}
                >
                  Parar Juego
                </button>
              </div>
              <div className="rounded-full border border-larioja-amarillo/40 bg-white/10 px-8 py-3 text-center backdrop-blur-md">
                <p className="font-montserrat text-xs font-bold uppercase tracking-[0.2em] text-larioja-amarillo">
                  {prizeLimitReached
                    ? "Sorteo finalizado"
                    : spinning
                      ? "Girando..."
                      : !autoRunning
                        ? "Automático en pausa"
                        : autoCountdown !== null
                          ? `Próximo giro en ${autoCountdown}s`
                          : "Giro automático"}
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning || loading || !!winner || prizeLimitReached || segments.length === 0}
              className={`rounded-full px-10 py-4 font-montserrat text-sm font-bold uppercase tracking-[0.2em] transition-all shadow-xl ${
                spinning || loading || !!winner || prizeLimitReached || segments.length === 0
                  ? "bg-white/10 text-white/30 cursor-not-allowed"
                  : "bg-larioja-amarillo text-larioja-azul hover:scale-105 hover:shadow-[0_0_30px_rgba(240,180,41,0.5)] active:scale-95"
              }`}
            >
              {prizeLimitReached
                ? "Sorteo finalizado"
                : spinning
                  ? "Girando..."
                  : "Girar Ruleta"}
            </button>
          )}
        </div>

        {/* Anuncio del Ganador: A la DERECHA en desktop */}
        <div className={`w-full max-w-lg transition-all duration-700 ${winner ? "opacity-100 translate-x-0 scale-100" : "opacity-0 translate-x-10 scale-95 pointer-events-none"}`}>
          {winner && (
            <div className="w-full rounded-3xl bg-white p-8 md:p-12 text-center shadow-[0_20px_50px_rgba(0,0,0,0.3)] border-b-8 border-larioja-amarillo">
              <Trophy size={80} className="mx-auto text-larioja-amarillo drop-shadow-lg mb-6" />
              <p className="font-montserrat text-xs font-bold uppercase tracking-[0.4em] text-gray-400 mb-2">
                ¡Tenemos un ganador!
              </p>
              <h3 className="break-words font-montserrat text-4xl md:text-5xl font-black uppercase text-larioja-azul leading-tight mb-8">
                {winner}
              </h3>
              <button
                onClick={handleContinue}
                className="w-full rounded-full bg-larioja-azul py-4 font-montserrat text-sm font-bold uppercase tracking-[0.2em] text-white transition-all hover:bg-[#02184a] shadow-lg"
              >
                Continuar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
