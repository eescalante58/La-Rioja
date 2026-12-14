"use client";

import { useEffect, useRef, useState } from "react";
import { KeyRound } from "lucide-react";

/** Props del diálogo que pide la clave de kiosko a la estación. */
interface KioskKeyPromptProps {
  /** Nombre del sorteo, para que el operador sepa qué clave ingresar. */
  wheelName: string;
  /** Mensaje de error (clave incorrecta, sorteo sin clave, etc.). */
  error?: string | null;
  /** Recibe la clave tecleada; el padre la guarda y reintenta. */
  onSubmit: (key: string) => void;
  /** Cierra el diálogo sin ingresar clave (opcional). */
  onCancel?: () => void;
}

/**
 * Diálogo modal que pide la clave de kiosko del sorteo. Se muestra una vez
 * por navegador: la clave correcta queda guardada y no se vuelve a pedir
 * hasta que el servidor la rechace (p. ej. se generó una clave nueva).
 */
export default function KioskKeyPrompt({
  wheelName,
  error,
  onSubmit,
  onCancel,
}: KioskKeyPromptProps) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (value.trim().length === 0) return;
    onSubmit(value.trim());
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kiosk-key-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-6 text-gray-900 shadow-2xl"
      >
        <div className="mb-2 flex items-center gap-2">
          <KeyRound size={20} className="text-larioja-azul" />
          <h2 id="kiosk-key-title" className="text-lg font-bold">
            Clave de kiosko
          </h2>
        </div>
        <p className="mb-4 text-sm text-gray-600">
          Ingresa la clave del sorteo <strong>{wheelName}</strong>. Te la
          entrega el administrador y solo se pide una vez en este navegador.
        </p>
        <input
          ref={inputRef}
          type="password"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
          aria-label="Clave de kiosko"
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center font-mono text-base tracking-wider outline-none focus:border-larioja-azul focus:ring-2 focus:ring-larioja-azul/30"
        />
        {error && (
          <p role="alert" className="mt-2 text-sm font-medium text-red-600">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-11 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            disabled={value.trim().length === 0}
            className="min-h-11 rounded-lg bg-larioja-azul px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            Guardar clave
          </button>
        </div>
      </form>
    </div>
  );
}
