import { redirectIfSessionExpired } from "@/lib/auth/sessionFeedback";
import { getErrorMessage } from "@/lib/utils";

/**
 * Valida que la cantidad de cartones asociados coincida con "N° Cartones".
 * Avisa con `alert` y devuelve `false` si no cumple.
 */
export function validateCardSelection(selectedCards: number[], cardsNumber: number): boolean {
  if (selectedCards.length === 0) {
    alert("Debe asociar al menos un cartón a la factura.");
    return false;
  }
  if (selectedCards.length !== cardsNumber) {
    alert(
      `Debe asociar exactamente ${cardsNumber} cartones (actualmente hay ${selectedCards.length} seleccionados).`,
    );
    return false;
  }
  return true;
}

interface SaveInvoiceOptions {
  /** POST crea (Factura Plus); PUT actualiza (Editar Factura). */
  method: "POST" | "PUT";
  /** Cuerpo multipart armado desde el formulario (`new FormData(form)`). */
  formData: FormData;
  /** Se ejecuta cuando el servidor confirma el guardado. */
  onSaved: () => void;
}

/**
 * Envía la factura a /api/bingo/invoices y maneja los errores igual en
 * ambos diálogos: sesión expirada → redirección a login; error del servidor
 * o inesperado → `alert`. Nunca lanza.
 */
export async function saveInvoice({
  method,
  formData,
  onSaved,
}: SaveInvoiceOptions): Promise<void> {
  try {
    const res = await fetch("/api/bingo/invoices", {
      method,
      body: formData,
    });
    const result = await res.json();
    if (result?.success) {
      onSaved();
    } else if (!redirectIfSessionExpired(result)) {
      alert("Error: " + (result?.error || "No se pudo guardar la factura."));
    }
  } catch (error) {
    console.error("Error saving invoice:", error);
    alert(
      "Error inesperado: " + (getErrorMessage(error) || "Consulte la consola para más detalles"),
    );
  }
}
