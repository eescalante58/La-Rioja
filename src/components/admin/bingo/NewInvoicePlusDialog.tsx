"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  Dialog,
  DialogPanel,
  Title,
  Text,
  TextInput,
  Button,
} from "@tremor/react";
import { Search, Hash, Ticket } from "lucide-react";
import { redirectIfSessionExpired } from "@/lib/auth/sessionFeedback";
import InventoryDialogs from "./InventoryDialogs";
import { getErrorMessage } from "@/lib/utils";
import { PLUS_LABEL_CLASS } from "./invoice/fieldStyles";
import {
  CustomerNameField,
  CustomerPhoneField,
  WhatsAppField,
} from "./invoice/CustomerFields";
import InvoiceTotals from "./invoice/InvoiceTotals";
import {
  InvoiceDateField,
  InvoiceStatusField,
  ObservationField,
  PaymentMethodField,
} from "./invoice/PaymentFields";
import PhoneAreaField from "./invoice/PhoneAreaField";
import SellerField from "./invoice/SellerField";
import { saveInvoice, validateCardSelection } from "./invoice/saveInvoice";
import { usePhoneArea } from "./invoice/usePhoneArea";
import { fetchSellers, filterSellers, useSellers } from "./invoice/useSellers";
import type {
  CountryCode,
  Invoice,
  InventoryEventRef,
  InvoiceEventContext,
  InvoiceWithCards,
} from "@/types/bingo";

interface NewInvoicePlusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentEvent: InvoiceEventContext | null;
  /**
   * Evento completo del selector de Ventas y Facturación: el diálogo de
   * inventario lo usa para el encabezado (event_name) y la carga de
   * cartones. Si no viene, se reconstruye desde `currentEvent`.
   */
  eventDetails?: InventoryEventRef | null;
  countries: CountryCode[];
  onSuccess: () => void;
  onWhatsApp: (invoice: InvoiceWithCards) => void;
}

/**
 * Diálogo "Nueva Factura Plus" optimizado para la cola de ventas del
 * evento:
 * - Layout compacto: todos los campos visibles sin scroll en pantalla
 *   de laptop (grids de 3-4 columnas, espaciados reducidos).
 * - Todas las operaciones van por los Route Handlers /api/bingo/* que
 *   responden JSON puro; las Server Actions re-renderizaban /admin/bingo
 *   completo y tardaban demasiado para atención en vivo.
 * - "Hasta Cartón" copia "Desde Cartón" hasta que el operador lo edite
 *   (venta típica = 1 cartón); al cambiarlo manualmente queda libre.
 */
export default function NewInvoicePlusDialog({
  isOpen,
  onClose,
  currentEvent,
  eventDetails,
  countries,
  onSuccess,
}: NewInvoicePlusDialogProps) {
  const [loading, setLoading] = useState(false);
  const [checkingRange, setCheckingRange] = useState(false);
  const [cardsNumber, setCardsNumber] = useState<number>(1);
  const [cardPrice, setCardPrice] = useState<number>(0);
  const area = usePhoneArea(countries);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [managerName, setInvoiceManagerName] = useState("");
  const { sellers, setSellers, addSellers } = useSellers();
  const [selectedCards, setSelectedInvoiceCards] = useState<number[]>([]);
  const [fromCard, setFromCard] = useState("");
  const [toCard, setToCard] = useState("");
  /** true si el operador editó "Hasta" manualmente: ya no se sincroniza. */
  const [toCardTouched, setToCardTouched] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>("efectivo");
  const [status, setStatus] = useState<string>("pagada");
  const [invoiceDate, setInvoiceDate] = useState<string>("");
  const [observation, setObservation] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [customerEmail, setCustomerEmail] = useState<string>("");

  /**
   * Datos de clientes ya facturados en el evento, para los contenedores
   * de sugerencias de nombre/email/teléfono/vendedor.
   */
  interface CustomerHint {
    name: string;
    email: string;
    phone: string;
    area: string;
  }
  const [customerHints, setCustomerHints] = useState<CustomerHint[]>([]);
  /** Qué lista de sugerencias está abierta (una a la vez). */
  const [activeSuggest, setActiveSuggest] = useState<
    "name" | "email" | "phone" | "seller" | null
  >(null);
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");
  const [autoNumbering, setAutoNumbering] = useState(false);
  /** Diálogo "Inventario de Cartones" abierto sobre este formulario. */
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  /** Mensaje breve "guardada" tras cada alta (el diálogo queda abierto). */
  const [savedFlash, setSavedFlash] = useState<string | null>(null);
  /**
   * Refs a los inputs no controlados (email y archivo): FormData los lee
   * directo del DOM, así que resetForm debe limpiarlos manualmente.
   */
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Genera y asigna el siguiente número automático "FactAut-NNNNNN"
   * (correlativo por empresa+evento, calculado en el servidor).
   */
  const handleAutoNumber = async () => {
    if (!currentEvent) return;
    setAutoNumbering(true);
    try {
      const res = await fetch(
        `/api/bingo/invoices/next-number?companyId=${currentEvent.companyId}&eventId=${encodeURIComponent(currentEvent.eventId)}`,
      );
      const result = await res.json();
      if (result?.success && result.data) {
        setInvoiceNumber(result.data);
      } else if (!redirectIfSessionExpired(result)) {
        alert(
          "Error: " +
            (result?.error || "No se pudo generar el número automático."),
        );
      }
    } catch {
      alert("Error de red al generar el número automático.");
    } finally {
      setAutoNumbering(false);
    }
  };

  const todayLocal = () => new Date().toLocaleDateString("en-CA");

  /**
   * Deja el formulario en blanco para la siguiente factura de la cola:
   * se conserva precio del evento, área, método de pago y fecha.
   */
  const resetForm = () => {
    setCardPrice(currentEvent?.cardValue ?? 0);
    setCardsNumber(1);
    area.resetArea();
    setPhoneNumber("");
    setWhatsappNumber("");
    setInvoiceManagerName("");
    setPaymentMethod("efectivo");
    setStatus("pagada");
    setInvoiceDate(todayLocal());
    setObservation("");
    setSelectedInvoiceCards([]);
    setCustomerName("");
    setCustomerEmail("");
    setInvoiceNumber("");
    setFromCard("");
    setToCard("");
    setToCardTouched(false);
    setActiveSuggest(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  useEffect(() => {
    if (currentEvent && isOpen) {
      resetForm();
      setSavedFlash(null);
      loadInitialData();
    }
  }, [currentEvent, isOpen]);

  useEffect(() => {
    const areaDigits = area.phoneArea.replace(/\+/g, "");
    const phone = phoneNumber.replace(/\D/g, "");
    if (areaDigits || phone) {
      setWhatsappNumber(`${areaDigits}${phone}`);
    }
  }, [area.phoneArea, phoneNumber]);

  const loadInitialData = async () => {
    if (!currentEvent) return;
    try {
      const uniqueSellers = await fetchSellers(
        currentEvent.companyId,
        currentEvent.eventId,
      );
      if (uniqueSellers) setSellers(uniqueSellers);
    } catch {
      // Lista de vendedores es solo una ayuda de autocompletado; si falla
      // el campo sigue aceptando texto libre.
    }

    // Historial de facturas del evento → sugerencias de cliente,
    // email, teléfono y vendedor (una entrada por nombre de cliente).
    try {
      const res = await fetch(
        `/api/bingo/invoices?companyId=${currentEvent.companyId}&eventId=${encodeURIComponent(currentEvent.eventId)}`,
      );
      const result = await res.json();
      if (result?.success && Array.isArray(result.data)) {
        const byName = new Map<string, CustomerHint>();
        const extraSellers = new Set<string>();
        for (const inv of result.data as Invoice[]) {
          if (inv.manager_name) extraSellers.add(inv.manager_name);
          if (!inv.customer_name || byName.has(inv.customer_name)) continue;
          byName.set(inv.customer_name, {
            name: inv.customer_name,
            email: inv.customer_email || "",
            phone: inv.phone_number || "",
            area: inv.phone_area || "",
          });
        }
        setCustomerHints(
          [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
        );
        if (extraSellers.size > 0) {
          addSellers(extraSellers);
        }
      }
    } catch {
      // Las sugerencias son una ayuda; si falla el formulario sigue manual.
    }
  };

  /** Aplica la sugerencia elegida: nombre + email + teléfono del cliente. */
  const applyCustomerHint = (hint: CustomerHint) => {
    setCustomerName(hint.name);
    if (hint.email) setCustomerEmail(hint.email);
    if (hint.phone) {
      setPhoneNumber(hint.phone);
      if (hint.area) {
        // iso2 vacío: permite que la bandera se redetecte por el código
        area.setArea(hint.area.startsWith("+") ? hint.area : `+${hint.area}`);
      }
    }
    setActiveSuggest(null);
  };

  /** Sugerencias filtradas según lo digitado (o todas si está vacío). */
  const nameHints = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    return q
      ? customerHints.filter((h) => h.name.toLowerCase().includes(q))
      : customerHints;
  }, [customerHints, customerName]);

  const emailHints = useMemo(() => {
    const emails = customerHints.filter((h) => h.email);
    const q = customerEmail.trim().toLowerCase();
    return q ? emails.filter((h) => h.email.toLowerCase().includes(q)) : emails;
  }, [customerHints, customerEmail]);

  const phoneHints = useMemo(() => {
    const phones = customerHints.filter((h) => h.phone);
    const q = phoneNumber.replace(/\D/g, "");
    return q ? phones.filter((h) => h.phone.replace(/\D/g, "").includes(q)) : phones;
  }, [customerHints, phoneNumber]);

  const sellerHints = useMemo(
    () => filterSellers(sellers, managerName),
    [sellers, managerName],
  );

  const handleVerifyRange = async () => {
    if (!fromCard || !toCard) {
      alert("Por favor ingrese ambos números del rango.");
      return;
    }
    const start = parseInt(fromCard);
    const end = parseInt(toCard);
    if (isNaN(start) || isNaN(end)) {
      alert("Números de cartón inválidos.");
      return;
    }
    if (end < start) {
      alert("El cartón 'Hasta' debe ser igual o mayor que el cartón 'Desde'.");
      return;
    }

    setCheckingRange(true);
    try {
      const res = await fetch("/api/bingo/cards/check-range", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: currentEvent?.companyId,
          eventId: currentEvent?.eventId,
          start,
          end,
        }),
      });
      const result = await res.json();
      if (result?.success) {
        const newNums = ((result.data || []) as { card_number: number }[]).map(
          (c) => c.card_number,
        );
        const combined = Array.from(
          new Set([...selectedCards, ...newNums]),
        ).sort((a, b) => a - b);

        if (combined.length > cardsNumber) {
          alert(
            `El rango cargado excederá la cantidad de cartones permitida (${cardsNumber}). Se truncará la lista.`,
          );
          setSelectedInvoiceCards(combined.slice(0, cardsNumber));
        } else {
          setSelectedInvoiceCards(combined);
        }
      } else if (!redirectIfSessionExpired(result)) {
        alert("Error: " + (result?.error || "No se pudo verificar el rango."));
      }
    } catch (error) {
      alert("Error al verificar rango: " + getErrorMessage(error));
    } finally {
      setCheckingRange(false);
    }
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validateCardSelection(selectedCards, cardsNumber)) return;

    setLoading(true);
    const formData = new FormData(e.currentTarget);

    await saveInvoice({
      method: "POST",
      formData,
      onSaved: () => {
        // Cola de ventas: el diálogo queda abierto y limpio para el
        // siguiente comprador; la lista se refresca vía onSuccess.
        onSuccess();
        resetForm();
        setSavedFlash(`Factura #${invoiceNumber} guardada`);
        setTimeout(() => setSavedFlash(null), 3000);
      },
    });
    setLoading(false);
  };

  /**
   * Evento para el diálogo de inventario: prioriza el objeto completo
   * (event_name para el encabezado); si falta, reconstruye lo mínimo
   * desde `currentEvent`.
   */
  const inventoryEvent =
    eventDetails ??
    (currentEvent
      ? {
          company_id: Number(currentEvent.companyId),
          event_id: currentEvent.eventId,
          event_name: currentEvent.eventId,
        }
      : null);

  /**
   * Cierra el formulario y también el inventario si quedó abierto
   * encima — sin esto el overlay quedaría huérfano.
   */
  const handleCloseAll = () => {
    setIsInventoryOpen(false);
    onClose();
  };

  return (
    <>
    <Dialog open={isOpen} onClose={handleCloseAll} static={true}>
      <div className="fixed inset-0 bg-gray-500/30 dark:bg-black/50 backdrop-blur-sm z-50" />
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <DialogPanel className="dialog-mobile max-w-6xl w-full bg-white dark:bg-gray-900 rounded-t-2xl sm:rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 transition-all duration-300 overflow-hidden flex flex-col max-h-[100dvh] sm:max-h-[98vh]">
          <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3 flex-shrink-0 bg-white/40 dark:bg-gray-900/40 backdrop-blur-md">
            <Title className="text-larioja-azul dark:text-larioja-amarillo whitespace-nowrap">
              Nueva Factura Plus
            </Title>
            <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              size="xs"
              variant="secondary"
              icon={Ticket}
              tooltip="Ver el inventario de cartones del evento"
              onClick={() => setIsInventoryOpen(true)}
            >
              Inventario
            </Button>
            <div className="text-right text-[10px] sm:text-xs font-bold text-gray-500 space-y-0.5 min-w-0">
              <div className="truncate">EVENTO: {currentEvent?.eventId}</div>
              {(invoiceNumber || customerName) && (
                <div className="text-larioja-azul dark:text-larioja-amarillo truncate">
                  FACTURA #{invoiceNumber || "—"}{" "}
                  {customerName ? `— ${customerName}` : ""}
                </div>
              )}
            </div>
            </div>
          </div>

          <form
            onSubmit={handleSave}
            className="flex flex-col flex-grow overflow-hidden"
            encType="multipart/form-data"
          >
            <div className="p-4 overflow-y-auto space-y-3 custom-scrollbar">
              <input
                type="hidden"
                name="company_id"
                value={currentEvent?.companyId}
              />
              <input
                type="hidden"
                name="event_id"
                value={currentEvent?.eventId}
              />

              {/* Fila 1: factura, fecha, pago, estado */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1 col-span-2 sm:col-span-1">
                  <Text className={PLUS_LABEL_CLASS}>
                    N° Factura
                  </Text>
                  <div className="flex gap-2">
                    <TextInput
                      name="invoice_number"
                      placeholder="F001-000001"
                      value={invoiceNumber}
                      onValueChange={setInvoiceNumber}
                      required
                    />
                    <button
                      type="button"
                      onClick={handleAutoNumber}
                      disabled={autoNumbering}
                      title="Generar número automático (FactAut-…)"
                      className="inline-flex shrink-0 items-center gap-1 self-stretch rounded-lg border border-larioja-azul/30 px-2.5 text-[10px] font-bold uppercase tracking-wider text-larioja-azul hover:bg-larioja-azul/10 disabled:opacity-50"
                    >
                      <Hash size={12} />
                      {autoNumbering ? "…" : "Auto"}
                    </button>
                  </div>
                </div>
                <InvoiceDateField value={invoiceDate} onChange={setInvoiceDate} />
                <PaymentMethodField
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                />
                <InvoiceStatusField
                  value={status}
                  onChange={(v) => {
                    setStatus(v);
                    // Donada: el valor del cartón es $0 por defecto
                    if (v === "Donada") setCardPrice(0);
                  }}
                />
              </div>

              {/* Fila 2: cliente y email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomerNameField
                  value={customerName}
                  onChange={setCustomerName}
                  inputProps={{
                    onFocus: () => setActiveSuggest("name"),
                    onBlur: () =>
                      setTimeout(
                        () =>
                          setActiveSuggest((s) => (s === "name" ? null : s)),
                        150,
                      ),
                    autoComplete: "off",
                  }}
                >
                  {activeSuggest === "name" && nameHints.length > 0 && (
                    <ul className="absolute left-0 z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900 custom-scrollbar">
                      {nameHints.map((h) => (
                        <li key={h.name}>
                          <button
                            type="button"
                            onMouseDown={() => applyCustomerHint(h)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
                          >
                            <span className="truncate font-medium text-gray-800 dark:text-gray-100">
                              {h.name}
                            </span>
                            <span className="shrink-0 text-xs text-gray-400">
                              {h.phone || h.email}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CustomerNameField>
                <div className="space-y-1 relative">
                  <Text className={PLUS_LABEL_CLASS}>
                    Email del Cliente
                  </Text>
                  <TextInput
                    name="customer_email"
                    type="email"
                    placeholder="juan@ejemplo.com"
                    value={customerEmail}
                    onValueChange={setCustomerEmail}
                    onFocus={() => setActiveSuggest("email")}
                    onBlur={() =>
                      setTimeout(
                        () =>
                          setActiveSuggest((s) => (s === "email" ? null : s)),
                        150,
                      )
                    }
                    autoComplete="off"
                  />
                  {activeSuggest === "email" && emailHints.length > 0 && (
                    <ul className="absolute left-0 z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900 custom-scrollbar">
                      {emailHints.map((h) => (
                        <li key={h.email}>
                          <button
                            type="button"
                            onMouseDown={() => applyCustomerHint(h)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
                          >
                            <span className="truncate font-medium text-gray-800 dark:text-gray-100">
                              {h.email}
                            </span>
                            <span className="shrink-0 text-xs text-gray-400">
                              {h.name}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Fila 3: contacto y vendedor */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <PhoneAreaField area={area} />
                <CustomerPhoneField
                  value={phoneNumber}
                  onChange={setPhoneNumber}
                  inputProps={{
                    type: "tel",
                    onFocus: () => setActiveSuggest("phone"),
                    onBlur: () =>
                      setTimeout(
                        () =>
                          setActiveSuggest((s) => (s === "phone" ? null : s)),
                        150,
                      ),
                    autoComplete: "off",
                  }}
                >
                  {activeSuggest === "phone" && phoneHints.length > 0 && (
                    <ul className="absolute left-0 z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900 custom-scrollbar">
                      {phoneHints.map((h) => (
                        <li key={`${h.phone}-${h.name}`}>
                          <button
                            type="button"
                            onMouseDown={() => applyCustomerHint(h)}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
                          >
                            <span className="truncate font-medium text-gray-800 dark:text-gray-100">
                              {h.phone}
                            </span>
                            <span className="shrink-0 text-xs text-gray-400">
                              {h.name}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CustomerPhoneField>
                <WhatsAppField
                  value={whatsappNumber}
                  onChange={setWhatsappNumber}
                  inputProps={{ type: "tel" }}
                />
                <SellerField
                  value={managerName}
                  onChange={setInvoiceManagerName}
                  inputProps={{
                    onFocus: () => setActiveSuggest("seller"),
                    onBlur: () =>
                      setTimeout(
                        () =>
                          setActiveSuggest((s) => (s === "seller" ? null : s)),
                        150,
                      ),
                  }}
                >
                  {activeSuggest === "seller" && sellerHints.length > 0 && (
                    <ul className="absolute left-0 z-50 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900 custom-scrollbar">
                      {sellerHints.map((s) => (
                        <li key={s}>
                          <button
                            type="button"
                            onMouseDown={() => {
                              setInvoiceManagerName(s);
                              setActiveSuggest(null);
                            }}
                            className="w-full px-3 py-2 text-left text-sm font-medium text-gray-800 hover:bg-gray-50 dark:text-gray-100 dark:hover:bg-gray-800"
                          >
                            {s}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </SellerField>
              </div>

              {/* Fila 4: imagen, cantidad, valor, total */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1 col-span-2 sm:col-span-1 min-w-0">
                  <Text className={PLUS_LABEL_CLASS}>
                    Imagen de Factura
                  </Text>
                  <input
                    ref={fileInputRef}
                    type="file"
                    name="invoice_file"
                    accept="image/*,.pdf"
                    className="block w-full text-xs text-gray-500 file:mr-2 file:py-2 file:px-3 file:rounded-full file:border-0 file:text-xs file:bg-larioja-azul/10 file:text-larioja-azul hover:file:bg-larioja-azul/20"
                  />
                </div>
                <InvoiceTotals
                  cardsNumber={cardsNumber}
                  cardPrice={cardPrice}
                  status={status}
                  onCardsNumberChange={(n) => {
                    setCardsNumber(n);
                    setSelectedInvoiceCards((prev) =>
                      prev.length > n ? prev.slice(0, Math.max(0, n)) : prev,
                    );
                  }}
                  onCardPriceChange={setCardPrice}
                />
              </div>

              {/* Fila 5: observación con espacio para detalle */}
              <ObservationField
                value={observation}
                onChange={setObservation}
                rows={2}
              />

              {/* Fila 6: cartones seleccionados + selector de rango */}
              <div className="space-y-1">
                <Text className="text-xs font-black uppercase text-gray-600 dark:text-gray-300 tracking-wider">
                  Asociar Cartones ({selectedCards.length} de {cardsNumber})
                </Text>
                <div className="border border-gray-200 dark:border-gray-800 rounded-lg p-2 bg-gray-50 dark:bg-gray-800/50 space-y-2">
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 max-h-32 overflow-y-auto">
                    {selectedCards.map((num) => (
                      <div
                        key={num}
                        className="flex items-center justify-center p-1.5 rounded border cursor-pointer transition-colors text-xs font-bold bg-larioja-azul text-white border-larioja-azul hover:bg-rose-600 hover:border-rose-600"
                        onClick={() => {
                          setSelectedInvoiceCards(
                            selectedCards.filter((n) => n !== num),
                          );
                        }}
                      >
                        #{num}
                      </div>
                    ))}
                    {selectedCards.length === 0 && (
                      <div className="col-span-full py-1 text-center text-gray-400 italic text-xs">
                        Sin cartones seleccionados — use el rango inferior
                      </div>
                    )}
                  </div>
                  <input
                    type="hidden"
                    name="associated_cards"
                    value={JSON.stringify(selectedCards)}
                  />
                  <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                    <div className="flex-grow grid grid-cols-2 gap-2">
                      <div className="space-y-0.5">
                        <Text className="text-xs font-black uppercase text-gray-600 dark:text-gray-300 tracking-wider">
                          Desde Cartón
                        </Text>
                        <TextInput
                          type="number"
                          placeholder="xxxxxx"
                          value={fromCard}
                          onValueChange={(v) => {
                            setFromCard(v);
                            // "Hasta" sigue a "Desde" hasta que el operador
                            // lo edite (venta típica: un solo cartón)
                            if (!toCardTouched) setToCard(v);
                          }}
                        />
                      </div>
                      <div className="space-y-0.5">
                        <Text className="text-xs font-black uppercase text-gray-600 dark:text-gray-300 tracking-wider">
                          Hasta Cartón
                        </Text>
                        <TextInput
                          type="number"
                          placeholder="xxxxxx"
                          value={toCard}
                          onValueChange={(v) => {
                            setToCard(v);
                            setToCardTouched(v !== "");
                          }}
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      icon={Search}
                      className="bg-larioja-azul w-full sm:w-auto"
                      onClick={handleVerifyRange}
                      loading={checkingRange}
                    >
                      Verificar
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-800 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3 flex-shrink-0 bg-gray-50/50">
              {savedFlash && (
                <span className="sm:mr-auto rounded-full bg-larioja-verde/15 px-4 py-1.5 text-xs font-bold text-larioja-verde text-center">
                  ✓ {savedFlash} — listo para el siguiente
                </span>
              )}
              <Button
                variant="secondary"
                color="rose"
                onClick={handleCloseAll}
                disabled={loading}
                type="button"
                className="w-full sm:w-auto"
                tooltip="Abandonar el formulario y volver a Ventas y Facturación"
              >
                Salir
              </Button>
              <Button
                variant="secondary"
                onClick={resetForm}
                disabled={loading}
                type="button"
                className="w-full sm:w-auto"
                tooltip="Limpiar los datos ingresados sin salir del formulario"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                loading={loading}
                className="bg-larioja-azul w-full sm:w-auto"
              >
                Guardar Factura
              </Button>
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>

    {/* Inventario como overlay encima del formulario: al cerrarlo se
        regresa a "Nueva Factura Plus" conservando los datos capturados. */}
    <InventoryDialogs
      isOpen={isInventoryOpen}
      onClose={() => setIsInventoryOpen(false)}
      event={inventoryEvent}
      countries={countries}
    />
    </>
  );
}
