import { getPageContent, getSectionContent } from "@/services/cms";
import type { SiteContent } from "@/types/cms";

/**
 * Datos de contacto de respaldo, los mismos que muestra el pie de página
 * cuando el CMS no trae el dato. Se comparten con `Footer` para que el pie y
 * los datos estructurados de Google digan siempre lo mismo.
 */
export const CONTACT_FALLBACK = {
  telefono1: "7731-0792",
  telefono2: "2248-4198",
  direccion: "Urb. Lomas de Altamira, Calzada El Zenzontle, block 2 #7, San Salvador",
  email: "lariojacflsv@gmail.com",
  youtube: "https://www.youtube.com/@LaRiojaCFL",
} as const;

/** Contacto institucional resuelto desde el CMS con sus respaldos. */
export interface SiteContact {
  telefonos: string[];
  direccion: string;
  email: string;
  /** Enlace a Google Maps, si está en el CMS. */
  mapsUrl?: string;
  /** Perfiles públicos (Facebook, Instagram, YouTube, X). */
  redes: string[];
}

/**
 * Normaliza un enlace guardado en el CMS (puede venir sin `https://`).
 * @param value Texto del CMS.
 * @returns URL absoluta o `undefined` si no es un enlace válido.
 */
function toUrl(value: string | undefined): string | undefined {
  const v = value?.trim();
  if (!v || v === "#" || v.startsWith("mailto:") || v.startsWith("Urb.")) return undefined;
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/**
 * Lee el enlace de una red social de la página `social media` del CMS,
 * primero desde `metadata.url` y luego desde `description`.
 * @param rows Filas de `social media`.
 * @param key `section_key` de la red.
 */
function socialUrl(rows: SiteContent[], key: string): string | undefined {
  const row = rows.find((r) => r.section_key === key);
  if (!row) return undefined;
  const meta = (row.metadata as Record<string, unknown>) || {};
  const metaUrl = typeof meta.url === "string" ? meta.url : undefined;
  return toUrl(metaUrl) ?? toUrl(row.description ?? undefined);
}

/**
 * Obtiene teléfono, dirección, correo, mapa y redes desde el CMS
 * (`home/cl_cta` y `social media`), con los mismos respaldos que el pie.
 * @returns Contacto institucional listo para datos estructurados.
 */
export async function getSiteContact(): Promise<SiteContact> {
  const [ctaResult, socialResult] = await Promise.allSettled([
    getSectionContent("home", "cl_cta"),
    getPageContent("social media"),
  ]);
  const cta = ctaResult.status === "fulfilled" ? ctaResult.value : null;
  const rows: SiteContent[] =
    socialResult.status === "fulfilled" && Array.isArray(socialResult.value)
      ? (socialResult.value as SiteContent[])
      : [];

  const ctaMeta = (cta?.metadata ?? {}) as Record<string, string>;
  const mapsRow = rows.find((r) => r.section_key === "google maps");
  const mapsDesc = mapsRow?.description?.trim() || "";

  const direccion =
    ctaMeta.direccion ||
    (mapsDesc && !mapsDesc.startsWith("http") ? mapsDesc : CONTACT_FALLBACK.direccion);

  const emailRaw = rows.find((r) => r.section_key === "email")?.description?.trim() ?? "";
  const emailClean = emailRaw.replace(/^(?:https?:\/\/|mailto:)+/i, "").trim();

  const redes = [
    socialUrl(rows, "facebook"),
    socialUrl(rows, "instagram"),
    socialUrl(rows, "youtube") ?? CONTACT_FALLBACK.youtube,
    socialUrl(rows, "x") ?? socialUrl(rows, "twitter"),
  ].filter((u): u is string => Boolean(u));

  return {
    telefonos: [
      ctaMeta.telefono_1 || CONTACT_FALLBACK.telefono1,
      ctaMeta.telefono_2 || CONTACT_FALLBACK.telefono2,
    ].filter(Boolean),
    direccion,
    email: emailClean && emailClean !== "#" ? emailClean : CONTACT_FALLBACK.email,
    mapsUrl: socialUrl(rows, "google maps"),
    redes,
  };
}
