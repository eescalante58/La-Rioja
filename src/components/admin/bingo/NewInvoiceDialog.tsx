"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogPanel,
  Title,
  Text,
  TextInput,
  Button,
} from "@tremor/react";
import { MessageCircle, CheckCircle, Eye } from "lucide-react";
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
import { digitsOf, usePhoneArea } from "./invoice/usePhoneArea";
import { fetchSellers, useSellers } from "./invoice/useSellers";
import type {
  CountryCode,
  InventoryCard,
  InvoiceEventContext,
  InvoiceWithCards,
} from "@/types/bingo";

/** Etiquetas de campo de "Editar Factura" (más pequeñas que las de Factura Plus). */
const EDIT_LABEL_CLASS =
  "text-[10px] font-bold uppercase text-gray-500 tracking-wider";

interface NewInvoiceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /**
   * Factura a consultar/editar. Es `null` solo mientras el diálogo está
   * cerrado: las facturas nuevas se crean en "Nueva Factura Plus".
   */
  invoice: InvoiceWithCards | null;
  currentEvent: InvoiceEventContext | null;
  countries: CountryCode[];
  onSuccess: () => void;
  onWhatsApp: (invoice: InvoiceWithCards) => void;
  readOnly?: boolean;
  /** Apila el diálogo sobre otros modales (z-110 en vez de z-50):
   *  usado cuando se abre encima de "Ventas del Día" u otro drill-down
   *  para que al cerrarlo se regrese al modal que lo invocó. */
  stacked?: boolean;
}

export default function NewInvoiceDialog({
  isOpen,
  onClose,
  invoice,
  currentEvent,
  countries,
  onSuccess,
  onWhatsApp,
  readOnly = false,
  stacked = false,
}: NewInvoiceDialogProps) {
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [cardsNumber, setCardsNumber] = useState<number>(1);
  const [cardPrice, setCardPrice] = useState<number>(0);
  const area = usePhoneArea(countries);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [managerName, setInvoiceManagerName] = useState("");
  const { sellers, setSellers } = useSellers();
  const [selectedCards, setSelectedInvoiceCards] = useState<number[]>([]);
  const [availableCards, setAvailableCardsForInvoice] = useState<
    Pick<InventoryCard, "card_number" | "card_status" | "invoice_number">[]
  >([]);
  const [paymentMethod, setPaymentMethod] = useState<string>("efectivo");
  const [status, setStatus] = useState<string>("pagada");
  const [invoiceDate, setInvoiceDate] = useState<string>("");
  const [observation, setObservation] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [invoiceNumber, setInvoiceNumber] = useState<string>("");

  /**
   * Secuencia de carga: cada llamada a loadInitialData incrementa el contador.
   * Si una respuesta asíncrona llega tarde (stale), se descarta para no
   * sobrescribir el estado con datos de una consulta anterior.
   */
  const loadSeq = useRef(0);

  /**
   * Fecha de hoy en formato YYYY-MM-DD usando la hora local del navegador.
   */
  const todayLocal = () => new Date().toLocaleDateString("en-CA");

  useEffect(() => {
    if (invoice) {
      setCardPrice(invoice.card_price ?? 0);
      setCardsNumber(invoice.cards_number ?? 1);
      // Normaliza el código guardado a formato "+NNN"; el iso2 se deduce
      // del código (con prioridad a EE.UU. para el +1 compartido).
      area.setArea(
        invoice.phone_area
          ? `+${digitsOf(String(invoice.phone_area))}`
          : "+503",
      );
      setPhoneNumber(invoice.phone_number || "");
      setWhatsappNumber(invoice.whatsapp_number || "");
      setInvoiceManagerName(invoice.manager_name || "");
      setPaymentMethod(invoice.payment_method || "efectivo");
      setStatus(invoice.status || "pagada");
      setInvoiceDate(invoice.invoice_date || todayLocal());
      setObservation(invoice.observation || "");
      setCustomerName(invoice.customer_name || "");
      setInvoiceNumber(invoice.invoice_number || "");
      
      // Initialize selected cards from prop if available
      if (invoice.associated_cards && invoice.associated_cards.length > 0) {
        setSelectedInvoiceCards(invoice.associated_cards.map(Number));
      } else {
        setSelectedInvoiceCards([]);
      }
    }
  }, [invoice, currentEvent]);

  useEffect(() => {
    const areaDigits = area.phoneArea.replace(/\+/g, "");
    const phone = phoneNumber.replace(/\D/g, "");
    if (areaDigits || phone) {
      setWhatsappNumber(`${areaDigits}${phone}`);
    }
  }, [area.phoneArea, phoneNumber]);

  useEffect(() => {
    if (isOpen && currentEvent) {
      loadInitialData();
    }
    // Solo recargar cuando cambia el evento, la factura o al abrir el diálogo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, currentEvent?.eventId, invoice]);

  const loadInitialData = async () => {
    if (!currentEvent || !invoice) return;
    const seq = ++loadSeq.current;
    setLoadingInitial(true);

    const targetInvNum = invoice.invoice_number ? String(invoice.invoice_number).trim() : null;

    /**
     * Consulta (readOnly): los cartones son siempre los de la factura.
     * Se toman de invoice.associated_cards si ya vienen, o se piden al
     * route handler /api/invoice (JSON puro, sin re-render RSC).
     * Nunca se consulta el inventario completo del evento.
     */
    if (readOnly) {
      try {
        let nums: number[] = [];
        if (invoice.associated_cards && invoice.associated_cards.length > 0) {
          nums = invoice.associated_cards.map(Number);
        } else if (targetInvNum) {
          const res = await fetch(`/api/invoice?n=${encodeURIComponent(targetInvNum)}`);
          const json = await res.json();
          if (json?.success && Array.isArray(json.data?.associated_cards)) {
            nums = json.data.associated_cards.map(Number);
          } else {
            console.error("[Consulta] /api/invoice:", json?.error || "sin cartones");
          }
        }
        if (seq !== loadSeq.current) return; // respuesta obsoleta
        nums.sort((a: number, b: number) => a - b);
        setSelectedInvoiceCards(nums);
        setAvailableCardsForInvoice(
          nums.map((n: number) => ({
            card_number: n,
            invoice_number: targetInvNum,
            card_status: "Vendido",
          })),
        );
      } catch (err) {
        console.error("[Consulta] Error cargando cartones de factura:", err);
      } finally {
        if (seq === loadSeq.current) setLoadingInitial(false);
      }
      return;
    }

    try {
      // Vendedores y cartones por Route Handlers JSON (sin re-render RSC)
      const evId = encodeURIComponent(currentEvent.eventId);
      const sellersPromise = fetchSellers(
        currentEvent.companyId,
        currentEvent.eventId,
      );
      const cardsPromise = fetch(
        `/api/bingo/cards?companyId=${currentEvent.companyId}&eventId=${evId}`,
      ).then((r) => r.json());

      const [sellersRes, cardsRes] = await Promise.all([sellersPromise, cardsPromise]);
      if (seq !== loadSeq.current) return; // respuesta obsoleta

      if (sellersRes) setSellers(sellersRes);

      if (typeof cardsRes === "object" && "data" in cardsRes) {
        const allCards = ((cardsRes.data || []) as InventoryCard[]).map((c) => ({
          ...c,
          card_number: Number(c.card_number)
        }));

        // En edición: disponibles, asignados y los ya vinculados a esta factura
        let eligible = allCards.filter(
          (c) =>
            c.card_status === "Disponible" ||
            c.card_status === "Asignado" ||
            (targetInvNum && String(c.invoice_number || "").trim() === targetInvNum),
        );

        // Sort: linked first, then by number
        eligible.sort((a, b) => {
          const aLinked =
            targetInvNum && String(a.invoice_number || "").trim() === targetInvNum ? 0 : 1;
          const bLinked =
            targetInvNum && String(b.invoice_number || "").trim() === targetInvNum ? 0 : 1;
          return aLinked - bLinked || a.card_number - b.card_number;
        });

        setAvailableCardsForInvoice(eligible);

        // Sync selection state with cards already linked to this invoice
        const linkedNums = eligible
          .filter((c) => {
            const cardInv = String(c.invoice_number || "").trim();
            return targetInvNum && cardInv === targetInvNum;
          })
          .map((c) => Number(c.card_number));

        setSelectedInvoiceCards(linkedNums);
      } else if (cardsRes?.error) {
        console.error("[Dialog] getEventCards error:", cardsRes.error);
      }
    } catch (err) {
      console.error("Error in loadInitialData:", err);
    } finally {
      if (seq === loadSeq.current) setLoadingInitial(false);
    }
  };

  /**
   * Persiste la factura via PUT /api/bingo/invoices. Este diálogo solo
   * edita o consulta facturas existentes — la creación vive en
   * "Nueva Factura Plus" (optimizada para la cola de ventas en vivo).
   */
  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validateCardSelection(selectedCards, cardsNumber)) return;

    setLoading(true);
    const formData = new FormData(e.currentTarget);

    await saveInvoice({
      method: "PUT",
      formData,
      onSaved: () => {
        alert("Factura actualizada exitosamente");
        onSuccess();
        onClose();
      },
    });
    setLoading(false);
  };

  // Sin factura no hay nada que editar ni consultar (el diálogo está cerrado).
  if (!invoice) return null;

  return (
    <Dialog open={isOpen} onClose={onClose} static={true}>
      <div className={`fixed inset-0 bg-gray-500/30 dark:bg-black/50 backdrop-blur-sm ${stacked ? "z-[110]" : "z-50"}`} />
      <div className={`fixed inset-0 ${stacked ? "z-[110]" : "z-50"} flex items-center justify-center p-4`}>
        <DialogPanel className={`${readOnly ? "max-w-4xl" : "max-w-2xl"} w-full bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 transition-all duration-300 overflow-hidden flex flex-col max-h-[95vh]`}>
          <div className={`${readOnly ? "p-4" : "p-6"} border-b border-gray-100 dark:border-gray-800 flex items-center justify-between flex-shrink-0 bg-white/40 dark:bg-gray-900/40 backdrop-blur-md`}>
            <Title className="text-larioja-azul dark:text-larioja-amarillo">
              {readOnly ? "Consulta de Factura" : "Editar Factura"}
            </Title>
            <div className="text-right text-xs font-bold text-gray-500 space-y-0.5">
              <div>EVENTO: {currentEvent?.eventId}</div>
              {(invoiceNumber || customerName) && (
                <div className="text-larioja-azul dark:text-larioja-amarillo">
                  FACTURA #{invoiceNumber || "—"} {customerName ? `— ${customerName}` : ""}
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSave} className="flex flex-col flex-grow overflow-hidden" encType="multipart/form-data">
            {/* Consulta (readOnly): layout denso para que toda la factura
                quepa en pantalla sin scroll vertical. */}
            <div className={`${readOnly ? "p-4 space-y-3" : "p-6 space-y-6"} overflow-y-auto custom-scrollbar`}>
              <input type="hidden" name="id" value={invoice.id} />
              <input type="hidden" name="company_id" value={currentEvent?.companyId} />
              <input type="hidden" name="event_id" value={currentEvent?.eventId} />

              <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${readOnly ? "sm:grid-cols-4" : ""}`}>
                <div className="space-y-1">
                  <Text className={EDIT_LABEL_CLASS}>N° Factura</Text>
                  <div className="flex gap-2">
                    <TextInput
                      name="invoice_number"
                      placeholder="F001-000001"
                      value={invoiceNumber}
                      onValueChange={setInvoiceNumber}
                      required
                      disabled={readOnly}
                    />
                  </div>
                </div>
                <InvoiceDateField
                  value={invoiceDate}
                  onChange={setInvoiceDate}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                  inputExtraClassName="disabled:opacity-50"
                  before={
                    invoice.created_at && (
                      <div className="space-y-1 mb-2">
                        <Text className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Registrado (created_at)</Text>
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={new Date(invoice.created_at).toLocaleString("es-SV", {
                            year: "numeric",
                            month: "2-digit",
                            day: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                            hour12: true,
                          })}
                          title={new Date(invoice.created_at).toISOString()}
                          className="w-full p-1.5 text-xs rounded-lg border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                        />
                      </div>
                    )
                  }
                />
                {/* En consulta cliente/email suben a la primera fila (4 col) */}
                <CustomerNameField
                  value={customerName}
                  onChange={setCustomerName}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                  className="space-y-1"
                />
                <div className="space-y-1">
                  <Text className={EDIT_LABEL_CLASS}>Email del Cliente</Text>
                  <TextInput
                    name="customer_email"
                    type="email"
                    placeholder="juan@ejemplo.com"
                    defaultValue={invoice.customer_email ?? undefined}
                    disabled={readOnly}
                  />
                </div>
              </div>

              {invoice.send_whatsapp_message && (
                <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800/30 rounded-lg">
                  <Text className="text-[10px] font-bold uppercase text-green-600 dark:text-green-400 tracking-wider mb-1 flex items-center gap-1">
                    <CheckCircle size={12} /> Registro de envío WhatsApp
                  </Text>
                  <p className="text-xs text-green-700 dark:text-green-300 italic">
                    {invoice.send_whatsapp_message}
                  </p>
                </div>
              )}

              <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 ${readOnly ? "sm:grid-cols-4" : ""}`}>
                <PhoneAreaField
                  area={area}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                  inputExtraClassName="disabled:opacity-50"
                />
                <CustomerPhoneField
                  value={phoneNumber}
                  onChange={setPhoneNumber}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                  className="space-y-1"
                />
                <WhatsAppField
                  value={whatsappNumber}
                  onChange={setWhatsappNumber}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                  action={
                    <Button
                      type="button"
                      variant="light"
                      icon={MessageCircle}
                      className="text-green-500"
                      onClick={() => onWhatsApp(invoice)}
                    />
                  }
                />
                {/* En edición ocupa su propia fila (col-span-3); en consulta
                    es la 4ª columna de la fila de contacto */}
                <SellerField
                  value={managerName}
                  onChange={setInvoiceManagerName}
                  label="Vendido por (Manager)"
                  labelClassName={EDIT_LABEL_CLASS}
                  className={`space-y-1 ${readOnly ? "" : "sm:col-span-3"}`}
                  inputExtraClassName="disabled:opacity-50"
                  inputProps={{ disabled: readOnly, list: "sellers-list-final" }}
                >
                  <datalist id="sellers-list-final">
                    {sellers.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </SellerField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <Text className={EDIT_LABEL_CLASS}>Imagen de Factura</Text>
                  {!readOnly && (
                    <input
                      type="file"
                      name="invoice_file"
                      accept="image/*,.pdf"
                      className="block w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:bg-larioja-azul/10 file:text-larioja-azul hover:file:bg-larioja-azul/20"
                    />
                  )}
                  {invoice.url_invoice && (
                    <a
                      href={invoice.url_invoice}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-larioja-azul hover:underline mt-1"
                    >
                      <Eye size={12} /> Ver imagen actual
                    </a>
                  )}
                </div>
                <PaymentMethodField
                  value={paymentMethod}
                  onChange={setPaymentMethod}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                />
                <InvoiceStatusField
                  value={status}
                  onChange={(v) => {
                    setStatus(v);
                    // Donada: el valor del cartón es $0 por defecto
                    if (v === "Donada") setCardPrice(0);
                  }}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <InvoiceTotals
                  cardsNumber={cardsNumber}
                  cardPrice={cardPrice}
                  status={status}
                  onCardsNumberChange={(n) => {
                    setCardsNumber(n);
                    // Si el nuevo tope es menor, conservar solo los primeros N seleccionados
                    setSelectedInvoiceCards((prev) =>
                      prev.length > n ? prev.slice(0, Math.max(0, n)) : prev,
                    );
                  }}
                  onCardPriceChange={setCardPrice}
                  disabled={readOnly}
                  labelClassName={EDIT_LABEL_CLASS}
                />
              </div>

              <ObservationField
                value={observation}
                onChange={setObservation}
                disabled={readOnly}
                labelClassName={EDIT_LABEL_CLASS}
                textareaClassName={`w-full p-2 text-sm rounded-lg border border-gray-200 dark:border-gray-800 bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-larioja-azul disabled:opacity-50 resize-none ${readOnly ? "min-h-[48px]" : "min-h-[80px]"}`}
              />

              <div className="space-y-1">
                <Text className="text-[10px] font-bold uppercase text-gray-500 tracking-wider">
                  {readOnly ? "Cartones Vendidos" : "Asociar Cartones"} ({selectedCards.length} de {cardsNumber})
                </Text>
                <div className={`border border-gray-200 dark:border-gray-800 rounded-lg p-3 ${readOnly ? "max-h-28 min-h-[64px]" : "max-h-40 min-h-[100px]"} overflow-y-auto bg-gray-50 dark:bg-gray-800/50 flex items-center justify-center relative`}>
                  {loadingInitial ? (
                    <div className="flex flex-col items-center gap-2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-larioja-azul" />
                      <Text className="text-[10px] text-gray-500">Cargando cartones...</Text>
                    </div>
                  ) : availableCards.filter(card => !readOnly || selectedCards.map(Number).includes(Number(card.card_number))).length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full self-start">
                      {availableCards
                        .filter(card => !readOnly || selectedCards.map(Number).includes(Number(card.card_number)))
                        .map((card) => (
                        <div
                          key={card.card_number}
                          title={
                            card.card_status === "Asignado"
                              ? "Asignado a un alumno"
                              : undefined
                          }
                          className={`flex items-center justify-center gap-1 p-2 rounded border cursor-pointer transition-colors text-xs font-bold ${
                            selectedCards.map(Number).includes(Number(card.card_number))
                              ? "bg-larioja-azul text-white border-larioja-azul"
                              : card.card_status === "Asignado"
                                ? "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700 hover:border-larioja-azul"
                                : "bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 hover:border-larioja-azul"
                          }`}
                          onClick={() => {
                            if (readOnly) return;
                            const num = Number(card.card_number);
                            if (selectedCards.map(Number).includes(num)) {
                              setSelectedInvoiceCards(selectedCards.filter((n) => Number(n) !== num));
                            } else if (selectedCards.length < cardsNumber) {
                              setSelectedInvoiceCards([...selectedCards, num].sort((a, b) => Number(a) - Number(b)));
                            }
                          }}
                        >
                          #{card.card_number}
                          {card.card_status === "Asignado" &&
                            !selectedCards.map(Number).includes(Number(card.card_number)) && (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                            )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Text className="text-gray-400 italic text-xs">No hay cartones asociados.</Text>
                  )}
                </div>
                <input type="hidden" name="associated_cards" value={JSON.stringify(selectedCards)} />
                <input type="hidden" name="selected_cards" value={JSON.stringify(selectedCards)} />
              </div>
            </div>

            <div className={`${readOnly ? "p-3" : "p-6"} border-t border-gray-100 dark:border-gray-800 flex justify-end gap-3 flex-shrink-0 bg-gray-50/50`}>
              <Button variant="secondary" onClick={onClose} disabled={loading} type="button">
                {readOnly ? "Cerrar" : "Cancelar"}
              </Button>
              {!readOnly && (
                <Button type="submit" loading={loading} className="bg-larioja-azul">
                  Actualizar Factura
                </Button>
              )}
            </div>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
