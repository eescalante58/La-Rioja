import { SITE_URL } from "@/lib/site";
import { OG_IMAGE } from "@/lib/seo";
import { getSiteContact } from "@/lib/seo/site-contact";

/**
 * Convierte un teléfono local de El Salvador (8 dígitos) a formato internacional.
 * @param tel Teléfono tal como se muestra en el sitio, por ejemplo `7731-0792`.
 */
function toInternational(tel: string): string {
  const digits = tel.replace(/\D/g, "");
  return digits.length === 8 ? `+503 ${digits.slice(0, 4)}-${digits.slice(4)}` : tel;
}

/**
 * Datos estructurados (JSON-LD de schema.org) de la institución para Google:
 * nombre, dirección, teléfonos, correo, logo y redes. No se ve en pantalla.
 * Toma los datos del CMS con los mismos respaldos que el pie de página.
 */
export async function OrganizationJsonLd() {
  const contact = await getSiteContact();

  // La última parte de la dirección es la ciudad ("..., San Salvador").
  const parts = contact.direccion.split(",").map((p) => p.trim()).filter(Boolean);
  const locality = parts.length > 1 ? parts[parts.length - 1] : undefined;
  const street = locality ? parts.slice(0, -1).join(", ") : contact.direccion;

  const data = {
    "@context": "https://schema.org",
    "@type": ["EducationalOrganization", "LocalBusiness"],
    "@id": `${SITE_URL}/#organizacion`,
    name: "Centro de Formación Laboral La Rioja",
    alternateName: ["La Rioja", "CFL La Rioja"],
    description:
      "Centro de formación laboral y desarrollo integral para jóvenes y adultos con discapacidad intelectual en San Salvador, El Salvador.",
    url: SITE_URL,
    logo: `${SITE_URL}/icon-512.png`,
    image: `${SITE_URL}${OG_IMAGE.url}`,
    foundingDate: "1994",
    parentOrganization: {
      "@type": "Organization",
      name: "Asociación de Padres y Amigos de Personas con Discapacidad Intelectual (ASPAPREM)",
      alternateName: "ASPAPREM",
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: street,
      ...(locality ? { addressLocality: locality } : {}),
      addressCountry: "SV",
    },
    telephone: toInternational(contact.telefonos[0] ?? ""),
    email: contact.email,
    contactPoint: contact.telefonos.map((tel) => ({
      "@type": "ContactPoint",
      telephone: toInternational(tel),
      contactType: "customer service",
      areaServed: "SV",
      availableLanguage: "es",
    })),
    ...(contact.mapsUrl ? { hasMap: contact.mapsUrl } : {}),
    ...(contact.redes.length ? { sameAs: contact.redes } : {}),
  };

  return (
    <script
      type="application/ld+json"
      // El contenido es JSON generado aquí; se escapa "<" para que ningún texto
      // del CMS pueda cerrar la etiqueta <script>.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
