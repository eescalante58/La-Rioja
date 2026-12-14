"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogPanel,
  Title,
  Text,
  Badge,
  Button,
  Flex,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
} from "@tremor/react";
import { ArrowLeft, Calendar, MinusSquare, PlusSquare, X } from "lucide-react";
import MobileCardTable from "../MobileCardTable";
import type { GroupInvoice, SalesSummaryGroup } from "@/app/admin/dashboard-core";
import { dashApi, type DashApiResponse } from "./dashboard-api";
import { formatCurrency, formatEventDate } from "./format";
import { useDrillDownData } from "./useDrillDownData";

interface EventDateSummaryModalProps {
  /** Fecha del evento (`events.event_date`) cuyo resumen de ventas se muestra. */
  eventDate: string;
  onClose: () => void;
  /** Abre la consulta de factura; devuelve `true` si se cargó. */
  onConsultInvoice: (invoiceNumber: string | number) => Promise<boolean>;
}

/**
 * Modal "Ventas del <fecha del evento>": resumen por vendedor / método de
 * pago / precio, con segundo nivel de facturas de cada agrupación.
 * Carga sus datos al montarse.
 */
export default function EventDateSummaryModal({
  eventDate,
  onClose,
  onConsultInvoice,
}: EventDateSummaryModalProps) {
  const { data, isLoading } = useDrillDownData<SalesSummaryGroup[]>(
    "sales-summary-by-date",
    `&date=${encodeURIComponent(eventDate)}`,
    "Error al cargar resumen: ",
    onClose,
    [],
  );
  /** Segundo nivel: facturas de la agrupación vendedor+método+precio. */
  const [eventDateGroup, setEventDateGroup] = useState<SalesSummaryGroup | null>(null);
  const [eventDateGroupInvoices, setEventDateGroupInvoices] = useState<GroupInvoice[]>([]);
  /** Vendedores expandidos en el resumen del día del evento. */
  const [expandedDateManagers, setExpandedDateManagers] = useState<Set<string>>(
    new Set(),
  );

  /**
   * Segundo nivel del resumen de la fecha del evento: facturas de la
   * agrupación (vendedor + método de pago + precio) seleccionada.
   */
  const handleEventDateGroup = async (group: SalesSummaryGroup) => {
    const res = await dashApi<DashApiResponse<GroupInvoice[]>>(
      "invoices-by-date-group",
      `&date=${encodeURIComponent(eventDate ?? "")}&manager=${encodeURIComponent(group.manager_name)}&method=${encodeURIComponent(group.payment_method)}&price=${group.card_price}`,
    );
    if (res.success) {
      setEventDateGroup(group);
      setEventDateGroupInvoices(res.data || []);
    } else {
      alert("Error al cargar facturas: " + (res.error || "Sin datos"));
    }
  };

  /** Expande/colapsa un vendedor en el resumen del día del evento. */
  const toggleDateManager = (managerName: string) => {
    setExpandedDateManagers((prev) => {
      const next = new Set(prev);
      if (next.has(managerName)) {
        next.delete(managerName);
      } else {
        next.add(managerName);
      }
      return next;
    });
  };

  if (isLoading || !data) return null;
  const eventDateSummary = data;

  /**
   * Resumen del día del evento agrupado por vendedor: cada fila padre
   * totaliza facturas/cartones/monto de sus grupos (método + precio), que
   * se despliegan como filas hijas al expandir con "+".
   */
  const eventDateManagerGroups = (() => {
    const map = new Map<
      string,
      {
        manager_name: string;
        rows: SalesSummaryGroup[];
        invoices_count: number;
        cards_number: number;
        total_amount: number;
      }
    >();
    for (const row of eventDateSummary) {
      const g = map.get(row.manager_name) ?? {
        manager_name: row.manager_name,
        rows: [] as SalesSummaryGroup[],
        invoices_count: 0,
        cards_number: 0,
        total_amount: 0,
      };
      g.rows.push(row);
      g.invoices_count += row.invoices_count;
      g.cards_number += row.cards_number;
      g.total_amount += row.total_amount;
      map.set(row.manager_name, g);
    }
    return [...map.values()].sort((a, b) => b.total_amount - a.total_amount);
  })();

  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel className="max-w-4xl w-full bg-white dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800 max-h-[90vh] sm:max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-6 border-b border-gray-100 dark:border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              {eventDateGroup && (
                <Button
                  variant="light"
                  icon={ArrowLeft}
                  tooltip="Volver al resumen"
                  onClick={() => {
                    setEventDateGroup(null);
                    setEventDateGroupInvoices([]);
                  }}
                />
              )}
              <div className="p-2 bg-blue-50 dark:bg-blue-500/10 rounded-lg text-blue-600 dark:text-blue-400">
                <Calendar size={24} />
              </div>
              <div>
                <Title className="dark:text-white">
                  {eventDateGroup
                    ? `Facturas — ${eventDateGroup.manager_name}`
                    : `Ventas del ${eventDate ? formatEventDate(eventDate) : "día del evento"}`}
                </Title>
                <div className="flex items-center gap-2 mt-1">
                  {eventDateGroup ? (
                    <>
                      <Text className="text-xs">
                        {eventDateGroup.payment_method} ·{" "}
                        {formatCurrency(eventDateGroup.card_price)} c/u
                      </Text>
                      <Badge size="xs" color="blue">
                        {eventDateGroupInvoices.length} factura(s)
                      </Badge>
                    </>
                  ) : (
                    <>
                      <Text className="text-xs">
                        Resumen por vendedor y método de pago
                      </Text>
                      <Badge size="xs" color="blue">
                        {eventDateSummary.reduce(
                          (s, r) => s + r.invoices_count,
                          0,
                        )}{" "}
                        factura(s)
                      </Badge>
                    </>
                  )}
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
            {eventDateGroup ? (
              eventDateGroupInvoices.length === 0 ? (
                <Text className="py-10 text-center text-gray-400 italic">
                  Sin facturas en esta agrupación.
                </Text>
              ) : (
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
                        <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                          N° Cartones
                        </TableHeaderCell>
                        <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                          Precio Cartón
                        </TableHeaderCell>
                        <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                          Total
                        </TableHeaderCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {eventDateGroupInvoices.map((inv) => (
                        <TableRow key={inv.invoice_number}>
                          <TableCell className="font-medium whitespace-nowrap">
                            <button
                              type="button"
                              className="text-larioja-verde font-bold hover:underline whitespace-nowrap"
                              onClick={async () => {
                                const ok = await onConsultInvoice(
                                  inv.invoice_number,
                                );
                                if (ok) onClose();
                              }}
                            >
                              #{inv.invoice_number}
                            </button>
                          </TableCell>
                          <TableCell className="dark:text-slate-200 truncate max-w-[220px]">
                            {inv.customer_name}
                          </TableCell>
                          <TableCell className="text-right dark:text-slate-200">
                            {inv.cards_number}
                          </TableCell>
                          <TableCell className="text-right dark:text-slate-200">
                            {formatCurrency(Number(inv.card_price || 0))}
                          </TableCell>
                          <TableCell className="text-right font-bold dark:text-white whitespace-nowrap">
                            {formatCurrency(Number(inv.total_amount || 0))}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-gray-50 dark:bg-slate-900">
                        <TableCell className="font-bold dark:text-white">
                          TOTAL
                        </TableCell>
                        <TableCell />
                        <TableCell className="text-right font-bold dark:text-white">
                          {eventDateGroupInvoices.reduce(
                            (s, i) => s + Number(i.cards_number || 0),
                            0,
                          )}
                        </TableCell>
                        <TableCell />
                        <TableCell className="text-right font-bold dark:text-white">
                          {formatCurrency(
                            eventDateGroupInvoices.reduce(
                              (s, i) => s + Number(i.total_amount || 0),
                              0,
                            ),
                          )}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </MobileCardTable>
              )
            ) : eventDateSummary.length === 0 ? (
              <Text className="py-10 text-center text-gray-400 italic">
                Sin ventas registradas en esta fecha.
              </Text>
            ) : (
              <MobileCardTable className="sm:min-w-[600px] md:min-w-full">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell className="dark:text-slate-400 uppercase text-[10px]">
                        Vendedor
                      </TableHeaderCell>
                      <TableHeaderCell className="dark:text-slate-400 uppercase text-[10px]">
                        Método de Pago
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                        N° Facturas
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                        N° Cartones
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                        Precio Cartón
                      </TableHeaderCell>
                      <TableHeaderCell className="text-right dark:text-slate-400 uppercase text-[10px]">
                        Total
                      </TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {eventDateManagerGroups.map((group) => (
                      <React.Fragment key={group.manager_name}>
                        <TableRow className="bg-gray-50/50 dark:bg-slate-900/30">
                          <TableCell className="font-bold whitespace-nowrap">
                            <Flex justifyContent="start" className="gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleDateManager(group.manager_name)
                                }
                                className="text-gray-500 hover:text-larioja-azul transition-colors"
                                title="Expandir métodos de pago"
                              >
                                {expandedDateManagers.has(
                                  group.manager_name,
                                ) ? (
                                  <MinusSquare size={18} />
                                ) : (
                                  <PlusSquare size={18} />
                                )}
                              </button>
                              <span className="text-larioja-azul dark:text-blue-400">
                                {group.manager_name}
                              </span>
                            </Flex>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge size="xs" color="slate">
                              {group.rows.length} método(s)
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-bold dark:text-white">
                            {group.invoices_count}
                          </TableCell>
                          <TableCell className="text-right font-bold dark:text-white">
                            {group.cards_number}
                          </TableCell>
                          <TableCell />
                          <TableCell className="text-right font-bold dark:text-white whitespace-nowrap">
                            {formatCurrency(group.total_amount)}
                          </TableCell>
                        </TableRow>
                        {expandedDateManagers.has(group.manager_name) &&
                          group.rows.map((row: SalesSummaryGroup, idx: number) => (
                            <TableRow
                              key={idx}
                              className="hover:bg-gray-50 dark:hover:bg-slate-800/50"
                            >
                              <TableCell className="pl-12 text-sm text-gray-400">
                                └
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <button
                                  type="button"
                                  title="Ver facturas de esta agrupación"
                                  onClick={() =>
                                    void handleEventDateGroup(row)
                                  }
                                >
                                  <Badge
                                    size="xs"
                                    color="emerald"
                                    className="cursor-pointer hover:opacity-80"
                                  >
                                    {row.payment_method}
                                  </Badge>
                                </button>
                              </TableCell>
                              <TableCell className="text-right text-sm text-gray-500">
                                {row.invoices_count}
                              </TableCell>
                              <TableCell className="text-right text-sm text-gray-500">
                                {row.cards_number}
                              </TableCell>
                              <TableCell className="text-right text-sm text-gray-500">
                                {formatCurrency(row.card_price)}
                              </TableCell>
                              <TableCell className="text-right text-sm font-medium dark:text-slate-200 whitespace-nowrap">
                                {formatCurrency(row.total_amount)}
                              </TableCell>
                            </TableRow>
                          ))}
                      </React.Fragment>
                    ))}
                    <TableRow className="bg-gray-50 dark:bg-slate-900">
                      <TableCell className="font-bold dark:text-white">
                        TOTAL GENERAL
                      </TableCell>
                      <TableCell />
                      <TableCell className="text-right font-bold dark:text-white">
                        {eventDateSummary.reduce(
                          (s, r) => s + r.invoices_count,
                          0,
                        )}
                      </TableCell>
                      <TableCell className="text-right font-bold dark:text-white">
                        {eventDateSummary.reduce(
                          (s, r) => s + r.cards_number,
                          0,
                        )}
                      </TableCell>
                      <TableCell />
                      <TableCell className="text-right font-bold dark:text-white">
                        {formatCurrency(
                          eventDateSummary.reduce(
                            (s, r) => s + r.total_amount,
                            0,
                          ),
                        )}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </MobileCardTable>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800 flex justify-end items-center flex-shrink-0">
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
