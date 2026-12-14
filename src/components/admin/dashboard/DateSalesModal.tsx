"use client";

import {
  Dialog,
  DialogPanel,
  Title,
  Text,
  Badge,
  Button,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
} from "@tremor/react";
import { DollarSign, X } from "lucide-react";
import MobileCardTable from "../MobileCardTable";
import type { DateInvoice } from "@/app/admin/dashboard-core";
import { formatCurrency } from "./format";
import { useDrillDownData } from "./useDrillDownData";

interface DateSalesModalProps {
  /** Fecha (columna del gráfico de ventas diarias) cuyas facturas se listan. */
  date: string;
  onClose: () => void;
  /** Abre la consulta de factura apilada; devuelve `true` si se cargó. */
  onConsultInvoice: (invoiceNumber: string | number) => Promise<boolean>;
}

/**
 * Modal "Ventas del Día": facturas cobradas en una fecha (drill-down del
 * gráfico de ventas diarias). Carga sus datos al montarse.
 */
export default function DateSalesModal({
  date,
  onClose,
  onConsultInvoice,
}: DateSalesModalProps) {
  const { data, isLoading } = useDrillDownData<DateInvoice[]>(
    "invoices-by-date",
    `&date=${encodeURIComponent(date)}`,
    "Error al cargar detalles: ",
    onClose,
  );
  if (isLoading || !data) return null;
  const invoices = data;

  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel className="max-w-5xl w-full bg-white dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800 max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-6 border-b border-gray-100 dark:border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 dark:bg-blue-500/10 rounded-lg text-blue-600 dark:text-blue-400">
                <DollarSign size={24} />
              </div>
              <div>
                <Title className="dark:text-white">
                  Ventas del Día: {date}
                </Title>
                <div className="flex items-center gap-2 mt-1">
                  <Text className="text-xs">Detalle de facturas cobradas</Text>
                  <Badge size="xs" color="blue">
                    {invoices.length} factura{invoices.length === 1 ? "" : "s"}
                  </Badge>
                </div>
              </div>
            </div>
            <Button
              variant="light"
              icon={X}
              onClick={onClose}
            />
          </div>

          <div className="flex-1 overflow-auto custom-scrollbar">
            <MobileCardTable className="sm:min-w-[600px] md:min-w-full">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell className="dark:text-slate-400 uppercase text-[10px]">
                      Factura
                    </TableHeaderCell>
                    <TableHeaderCell className="dark:text-slate-400 uppercase text-[10px]">
                      Cliente
                    </TableHeaderCell>
                    <TableHeaderCell className="dark:text-slate-400 uppercase text-[10px]">
                      Vendedor
                    </TableHeaderCell>
                    <TableHeaderCell className="dark:text-slate-400 uppercase text-[10px]">
                      Pago
                    </TableHeaderCell>
                    <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                      Cartones
                    </TableHeaderCell>
                    <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                      Monto
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {invoices.map((inv) => (
                    <TableRow key={inv.invoice_number}>
                      <TableCell className="font-medium whitespace-nowrap">
                        <button
                          type="button"
                          className="text-larioja-verde font-bold hover:underline whitespace-nowrap"
                          /* El modal del día queda montado detrás (la consulta va
                             apilada, stacked): al cerrarla se regresa a este listado. */
                          onClick={() => void onConsultInvoice(inv.invoice_number)}
                        >
                          #{inv.invoice_number}
                        </button>
                      </TableCell>
                      <TableCell className="dark:text-slate-200 truncate max-w-[200px]">
                        {inv.customer_name}
                      </TableCell>
                      <TableCell className="dark:text-slate-400 whitespace-nowrap">
                        {inv.manager_name || "-"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge size="xs" color="slate">
                          {inv.payment_method}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right dark:text-slate-200 whitespace-nowrap">
                        {inv.cards_number ?? "—"}
                      </TableCell>
                      <TableCell className="text-right font-bold dark:text-white whitespace-nowrap">
                        {formatCurrency(inv.total_amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </MobileCardTable>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800 flex justify-between items-center flex-shrink-0">
            <Text className="font-bold">
              {invoices.length} factura
              {invoices.length === 1 ? "" : "s"} ·{" "}
              {invoices.reduce(
                (s, i) => s + (Number(i.cards_number) || 0),
                0,
              )}{" "}
              cartones · Total:{" "}
              {formatCurrency(
                invoices.reduce((s, i) => s + Number(i.total_amount), 0),
              )}
            </Text>
            <Button
              onClick={onClose}
              className="bg-larioja-azul"
            >
              Cerrar
            </Button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
