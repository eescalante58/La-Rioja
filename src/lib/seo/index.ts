import type { Metadata } from "next";

/** Ciudad de la sede, usada en títulos y descripciones para búsquedas locales. */
export const SITE_CITY = "San Salvador";

/**
 * Imagen para tarjetas al compartir (WhatsApp, Facebook, X).
 * Es el mismo logo de `LogoLaRioja.webp` convertido a JPG, porque WhatsApp
 * no siempre muestra WebP en la vista previa del enlace.
 */
export const OG_IMAGE = {
  url: "/og-image.jpg",
  width: 1200,
  height: 630,
  alt: "La Rioja - Centro de Formación Laboral para Personas con Discapacidad Intelectual",
  type: "image/jpeg",
} as const;

/**
 * Agrega la ciudad al título si aún no la menciona, para que Google asocie la
 * página con búsquedas locales ("... en San Salvador").
 * @param title Título de la pestaña (normalmente editado en el CMS).
 * @returns El mismo título, o el título con " en San Salvador" al final.
 */
export function withCity(title: string): string {
  return /salvador/i.test(title) ? title : `${title} en ${SITE_CITY}`;
}

/** Datos mínimos de Open Graph de una página. */
interface PageOpenGraphInput {
  title: string;
  description: string;
  /** Ruta relativa de la página, por ejemplo `/about`. */
  url: string;
}

/**
 * Open Graph completo de una página pública.
 * Next.js reemplaza (no combina) el `openGraph` del layout cuando una página
 * define el suyo, así que aquí se repiten imagen, tipo, idioma y nombre del
 * sitio para que no se pierdan al compartir el enlace.
 * @param input Título, descripción y ruta de la página.
 * @returns Objeto `openGraph` listo para `Metadata`.
 */
export function pageOpenGraph({ title, description, url }: PageOpenGraphInput): Metadata["openGraph"] {
  return {
    type: "website",
    locale: "es_SV",
    siteName: "La Rioja",
    title,
    description,
    url,
    images: [OG_IMAGE],
  };
}

/**
 * Tarjeta de X/Twitter equivalente a `pageOpenGraph`.
 * @param title Título de la página.
 * @param description Descripción de la página.
 * @returns Objeto `twitter` listo para `Metadata`.
 */
export function pageTwitter(title: string, description: string): Metadata["twitter"] {
  return {
    card: "summary_large_image",
    title,
    description,
    images: [OG_IMAGE.url],
  };
}
