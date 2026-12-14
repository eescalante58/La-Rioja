"use client";

import { useState } from "react";
import {
  Dialog,
  DialogPanel,
  Title,
  Text,
  Button,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
} from "@tremor/react";
import { ArrowLeft, User, X } from "lucide-react";
import MobileCardTable from "../MobileCardTable";
import type { CustomerInvoice, InvoiceCard } from "@/app/admin/dashboard-core";
import { dashApi, type DashApiResponse } from "./dashboard-api";
import { formatCurrency } from "./format";
import InvoiceCardsTable from "./InvoiceCardsTable";
import { useDrillDownData } from "./useDrillDownData";

interface CustomerInvoicesModalProps {
  /** Cliente del ranking "Clientes con más Cartones" cuyas facturas se listan. */
  customerName: string;
  onClose: () => void;
}

/**
 * Modal de facturas de un cliente: cliente → facturas pagadas → cartones de
 * una factura. Carga sus datos al montarse.
 */
export default function CustomerInvoicesModal({
  customerName,
  onClose,
}: CustomerInvoicesModalProps) {
  const { data: customerInvoices, isLoading } = useDrillDownData<
    CustomerInvoice[]
  >(
    "invoices-by-customer",
    `&customer=${encodeURIComponent(customerName)}`,
    "Error al cargar facturas del cliente: ",
    onClose,
  );
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
  const [invoiceCards, setInvoiceCards] = useState<InvoiceCard[]>([]);

  const handleInvoiceCards = async (invoiceNumber: string) => {
    const res = await dashApi<DashApiResponse<InvoiceCard[]>>(
      "invoice-cards",
      `&invoice=${encodeURIComponent(invoiceNumber)}`,
    );
    if (res.success && res.data) {
      setSelectedInvoice(invoiceNumber);
      setInvoiceCards(res.data);
    } else {
      alert("Error al cargar cartones: " + (res.error || "Sin datos"));
    }
  };

  if (isLoading || !customerInvoices) return null;

  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel className="max-w-7xl w-full bg-gray-100 dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between mb-6 flex-shrink-0">
            <div className="flex items-center gap-3">
              {selectedInvoice && (
                <Button
                  variant="light"
                  icon={ArrowLeft}
                  onClick={() => {
                    setSelectedInvoice(null);
                    setInvoiceCards([]);
                  }}
                  tooltip="Volver"
                />
              )}
              <div className="p-2 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg text-emerald-600 dark:text-emerald-400">
                <User size={24} />
              </div>
              <div>
                <Title className="dark:text-white">
                  {selectedInvoice
                    ? `Factura N° ${selectedInvoice}`
                    : customerName}
                </Title>
                <Text className="text-xs dark:text-slate-400">
                  {selectedInvoice
                    ? `${invoiceCards.length} cartón(es) — ${customerName}`
                    : `${customerInvoices.length} factura(s)`}
                </Text>
              </div>
            </div>
            <Button variant="light" icon={X} onClick={onClose} />
          </div>

          {!selectedInvoice ? (
            <div className="flex-1 overflow-auto custom-scrollbar">
              <Text className="text-xs font-bold text-larioja-azul dark:text-blue-400 mb-2">
                Click en el número de factura, para ver el detalle de
                cartones.
              </Text>
              <MobileCardTable className="sm:min-w-[800px] md:min-w-full">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>N° Factura</TableHeaderCell>
                      <TableHeaderCell>Teléfono</TableHeaderCell>
                      <TableHeaderCell>Fecha</TableHeaderCell>
                      <TableHeaderCell className="text-right">
                        N° Cartones
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right">
                        Valor Cartón
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right">
                        Total
                      </TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {customerInvoices.map((inv, idx) => (
                      <TableRow key={idx}>
                        <TableCell>
                          <button
                            type="button"
                            className="text-larioja-verde font-bold hover:underline whitespace-nowrap"
                            onClick={() =>
                              handleInvoiceCards(inv.invoice_number)
                            }
                          >
                            {inv.invoice_number}
                          </button>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {inv.whatsapp_number ||
                            `${inv.phone_area || ""}${inv.phone_number || ""}` ||
                            "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {inv.invoice_date
                            ? new Date(
                                `${inv.invoice_date}T12:00:00`,
                              ).toLocaleDateString("es-SV")
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {inv.cards_number}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(Number(inv.card_price || 0))}
                        </TableCell>
                        <TableCell className="text-right font-bold">
                          {formatCurrency(Number(inv.total_amount || 0))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </MobileCardTable>
            </div>
            ) : (
              <InvoiceCardsTable cards={invoiceCards} />
          )}

          <div className="mt-8 flex-shrink-0">
            <Button
              onClick={onClose}
              className="w-full bg-larioja-azul"
            >
              Cerrar
            </Button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
