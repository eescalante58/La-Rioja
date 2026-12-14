import { useMemo, useState } from "react";
import type { CountryCode } from "@/types/bingo";

/** Solo dígitos: "+1-721" → "1721" (algunos códigos traen guiones). */
export const digitsOf = (v: string) => v.replace(/\D/g, "");

/** URL de bandera por ISO2 (flagcdn — los emojis de bandera no se ven en Windows). */
export const flagUrl = (iso2: string, w: 20 | 40 = 40) =>
  `https://flagcdn.com/w${w}/${iso2.toLowerCase()}.png`;

/**
 * Estado y lógica del selector de código de área por país, compartido por
 * los diálogos de factura.
 *
 * - `phoneIso2` fija el país elegido a mano (distingue US de CA con el +1);
 *   vacío significa "deducir el país por lo digitado".
 * - La búsqueda es por dígitos del código (prefijo); la lista solo se filtra
 *   cuando el usuario está digitando (`isTypingArea`).
 *
 * @param countries Países con su código telefónico (ya ordenados por el servidor).
 */
export function usePhoneArea(countries: CountryCode[]) {
  const [phoneArea, setPhoneArea] = useState("+503");
  const [phoneIso2, setPhoneIso2] = useState("SV");
  const [areaListOpen, setAreaListOpen] = useState(false);
  /** true si el usuario esta digitando en el area code (activa el filtro). */
  const [isTypingArea, setIsTypingArea] = useState(false);

  /**
   * Países ordenados alfabéticamente por nombre (es). El prop ya viene
   * ordenado desde el servidor; el sort defensivo lo garantiza aunque la
   * fuente cambie.
   */
  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name, "es")),
    [countries],
  );

  // País detectado: prioriza iso2 si existe (selección manual);
  // si no (digitando), busca por código exacto o prefijo único.
  // Para el código +1, prioriza Estados Unidos si no hay selección manual.
  const selectedCountry = useMemo(() => {
    if (phoneIso2) {
      const match = countries.find((c) => c.iso2 === phoneIso2);
      if (match) return match;
    }
    const digits = digitsOf(phoneArea);
    if (!digits) return null;
    const exactMatches = countries.filter((c) => digitsOf(c.phone_code) === digits);
    if (exactMatches.length > 0) {
      if (digits === "1") {
        const us = exactMatches.find((c) => c.iso2 === "US");
        if (us) return us;
      }
      return exactMatches[0];
    }
    const candidates = countries.filter((c) => digitsOf(c.phone_code).startsWith(digits));
    return candidates.length === 1 ? candidates[0] : null;
  }, [phoneArea, phoneIso2, countries]);

  // Lista del dropdown: ordenada alfabéticamente. Se filtra solo si el
  // usuario está digitando (isTypingArea); al solo enfocar el campo se
  // muestra la lista completa.
  const filteredCountries = useMemo(() => {
    if (!isTypingArea) return sortedCountries;
    const digits = digitsOf(phoneArea);
    if (!digits) return sortedCountries;
    return sortedCountries.filter((c) => digitsOf(c.phone_code).startsWith(digits));
  }, [phoneArea, sortedCountries, isTypingArea]);

  /** Fija el código (y el país si se conoce; "" lo deduce por el código). */
  const setArea = (area: string, iso2 = "") => {
    setPhoneArea(area);
    setPhoneIso2(iso2);
  };

  /** Deja el selector en el valor inicial (+503, El Salvador). */
  const resetArea = () => setArea("+503", "SV");

  /** El usuario digita en el campo: normaliza a "+NNN" y limpia el iso2. */
  const typeArea = (raw: string) => {
    const v = raw.replace(/[^\d+]/g, "");
    setPhoneArea(v === "" || v.startsWith("+") ? v : `+${v}`);
    setPhoneIso2(""); // Limpia iso2 para permitir deteccion por prefijo
    setAreaListOpen(true);
    setIsTypingArea(true);
  };

  /** Al enfocar se muestra la lista completa (sin filtrar). */
  const focusArea = () => {
    setAreaListOpen(true);
    setIsTypingArea(false);
  };

  /** Cierra la lista con un retardo para no perder el clic en una opción. */
  const blurArea = () => {
    setTimeout(() => setAreaListOpen(false), 150);
  };

  /** Elige un país de la lista: fija código e iso2 (US vs CA). */
  const pickCountry = (country: CountryCode) => {
    setPhoneArea(
      country.phone_code.startsWith("+") ? country.phone_code : `+${country.phone_code}`,
    );
    setPhoneIso2(country.iso2);
    setAreaListOpen(false);
  };

  return {
    phoneArea,
    phoneIso2,
    areaListOpen,
    selectedCountry,
    filteredCountries,
    setArea,
    resetArea,
    typeArea,
    focusArea,
    blurArea,
    pickCountry,
  };
}

/** Tipo del objeto que devuelve {@link usePhoneArea}. */
export type PhoneAreaState = ReturnType<typeof usePhoneArea>;
