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
import type {
  CustomerInvoice,
  InvoiceCard,
  ManagerBreakdown,
} from "@/app/admin/dashboard-core";
import { dashApi, type DashApiResponse } from "./dashboard-api";
import { formatCurrency } from "./format";
import InvoiceCardsTable from "./InvoiceCardsTable";
import { useDrillDownData } from "./useDrillDownData";

interface ManagerBreakdownModalProps {
  /** Venta realizada del evento: base de las barras de porcentaje. */
  realized?: number;
  onClose: () => void;
}

/**
 * Modal "Ventas por Vendedor": desglose por vendedor → facturas del
 * vendedor → cartones de una factura. Carga sus datos al montarse.
 */
export default function ManagerBreakdownModal({
  realized,
  onClose,
}: ManagerBreakdownModalProps) {
  const { data: managerBreakdown, isLoading } = useDrillDownData<
    ManagerBreakdown[]
  >("sales-by-manager", "", "Error al cargar desglose: ", onClose);
  const [selectedManager, setSelectedManager] = useState<string | null>(null);
  const [managerInvoices, setManagerInvoices] = useState<CustomerInvoice[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
  const [invoiceCards, setInvoiceCards] = useState<InvoiceCard[]>([]);

  const handleManagerInvoices = async (managerName: string) => {
    const res = await dashApi<DashApiResponse<CustomerInvoice[]>>(
      "invoices-by-manager",
      `&manager=${encodeURIComponent(managerName)}`,
    );
    if (res.success && res.data) {
      setSelectedManager(managerName);
      setManagerInvoices(res.data);
      setSelectedInvoice(null);
      setInvoiceCards([]);
    } else {
      alert("Error al cargar facturas: " + (res.error || "Sin datos"));
    }
  };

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

  if (isLoading || !managerBreakdown) return null;

  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel
          className={`${selectedManager ? "max-w-7xl" : "max-w-md"} w-full bg-gray-100 dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col`}
        >
          <div className="flex items-center justify-between mb-6 flex-shrink-0">
            <div className="flex items-center gap-3">
              {selectedManager && (
                <Button
                  variant="light"
                  icon={ArrowLeft}
                  onClick={() => {
                    if (selectedInvoice) {
                      setSelectedInvoice(null);
                      setInvoiceCards([]);
                    } else {
                      setSelectedManager(null);
                      setManagerInvoices([]);
                    }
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
                    : selectedManager
                      ? selectedManager
                      : "Ventas por Vendedor"}
                </Title>
                {selectedInvoice ? (
                  <Text className="text-xs dark:text-slate-400">
                    {invoiceCards.length} cartón(es) — {selectedManager}
                  </Text>
                ) : (
                  selectedManager && (
                    <Text className="text-xs dark:text-slate-400">
                      {managerInvoices.length} factura(s) gestionada(s)
                    </Text>
                  )
                )}
              </div>
            </div>
            <Button variant="light" icon={X} onClick={onClose} />
          </div>

          {!selectedManager ? (
            <div className="space-y-4 overflow-y-auto pr-1 flex-1 custom-scrollbar">
              <Text className="text-xs font-bold text-larioja-azul dark:text-blue-400">
                Click en el nombre del vendedor para consultar detalle de
                facturas.
              </Text>
              {managerBreakdown.map((m) => (
                <div
                  key={m.name}
                  className="space-y-1 cursor-pointer group"
                  onClick={() => handleManagerInvoices(m.name)}
                >
                  <div className="flex justify-between text-sm">
                    <span className="font-medium dark:text-slate-200 group-hover:text-larioja-verde group-hover:underline">
                      {m.name}
                    </span>
                    <span className="font-bold dark:text-white">
                      {formatCurrency(m.value)}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-larioja-azul dark:bg-blue-600 rounded-full"
                      style={{ width: `${(m.value / (realized ?? 0)) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : !selectedInvoice ? (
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
                      <TableHeaderCell>Cliente</TableHeaderCell>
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
                    {managerInvoices.map((inv, idx) => (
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
                        <TableCell className="max-w-[200px] truncate">
                          {inv.customer_name}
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
              onClick={() => {
                if (selectedInvoice) {
                  setSelectedInvoice(null);
                  setInvoiceCards([]);
                } else if (selectedManager) {
                  setSelectedManager(null);
                  setManagerInvoices([]);
                } else {
                  onClose();
                }
              }}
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
