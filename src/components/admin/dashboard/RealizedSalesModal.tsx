"use client";

import {
  Dialog,
  DialogPanel,
  Title,
  Text,
  Metric,
  Flex,
  Badge,
  Button,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
  AreaChart,
} from "@tremor/react";
import { TrendingUp, X } from "lucide-react";
import type { DailySale } from "@/app/admin/dashboard-core";
import { formatCurrency } from "./format";

interface RealizedSalesModalProps {
  /** Ventas diarias del evento (ya vienen en `data`, no requiere fetch). */
  dailySales?: DailySale[];
  /** Venta realizada total del evento. */
  realized?: number;
  onClose: () => void;
}

/**
 * Modal "Análisis de Ventas por Día": tabla diaria y gráfico de ventas
 * acumuladas, calculados con los datos que el panel ya tiene.
 */
export default function RealizedSalesModal({
  dailySales,
  realized,
  onClose,
}: RealizedSalesModalProps) {
  return (
    <Dialog open onClose={onClose} static={true}>
      <div className="fixed inset-0 bg-gray-500/30 dark:bg-black/50 backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
        <DialogPanel className="max-w-5xl w-full bg-white dark:bg-gray-900 p-6 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-800 flex flex-col max-h-[95vh]">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-amber-50 p-2 rounded-lg text-amber-600">
                <TrendingUp size={24} />
              </div>
              <div>
                <Title>Análisis de Ventas por Día</Title>
                <Text className="text-xs">Ventas acumuladas y conteo de facturas del evento.</Text>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Tabla de ventas por día */}
              <div className="flex flex-col">
                <Flex justifyContent="between" alignItems="center" className="mb-4">
                  <Title className="text-sm font-bold uppercase text-gray-500">Detalle Diario</Title>
                  <div className="flex gap-4">
                    <div className="text-right">
                      <Text className="text-[10px] font-bold uppercase text-slate-400">Total Facturas</Text>
                      <Text className="text-sm font-black text-larioja-azul dark:text-larioja-amarillo">
                        {(dailySales || []).reduce((acc: number, d: DailySale) => acc + (d.count || 0), 0)}
                      </Text>
                    </div>
                    <div className="text-right border-l border-gray-100 dark:border-gray-800 pl-4">
                      <Text className="text-[10px] font-bold uppercase text-slate-400">Total Cartones</Text>
                      <Text className="text-sm font-black text-larioja-azul dark:text-larioja-amarillo">
                        {(dailySales || []).reduce((acc: number, d: DailySale) => acc + (d.cards || 0), 0)}
                      </Text>
                    </div>
                    <div className="text-right border-l border-gray-100 dark:border-gray-800 pl-4">
                      <Text className="text-[10px] font-bold uppercase text-slate-400">Total Ventas</Text>
                      <Text className="text-sm font-black text-larioja-verde">
                        {formatCurrency((dailySales || []).reduce((acc: number, d: DailySale) => acc + d.total, 0))}
                      </Text>
                    </div>
                  </div>
                </Flex>
                <Table>
                  <TableHead>
                    <TableRow className="bg-gray-50 dark:bg-slate-800/50">
                      <TableHeaderCell>Fecha</TableHeaderCell>
                      <TableHeaderCell className="text-right">Facturas</TableHeaderCell>
                      <TableHeaderCell className="text-right">Total Ventas</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {[...(dailySales || [])]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((day) => (
                        <TableRow key={day.date}>
                          <TableCell className="font-medium">{day.date}</TableCell>
                          <TableCell className="text-right">
                            <Badge size="xs" color="blue">{day.count}</Badge>
                          </TableCell>
                          <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(day.total)}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>

              {/* Gráfico de ventas acumuladas */}
              <div className="flex flex-col">
                <Title className="text-sm font-bold uppercase text-gray-500 mb-4">Ventas Acumuladas</Title>
                <div className="min-h-[300px]">
                  {(() => {
                    let cumulativeTotal = 0;
                    let cumulativeCount = 0;
                    const chartData = [...(dailySales || [])]
                      .sort((a, b) => a.date.localeCompare(b.date))
                      .map((day) => {
                        cumulativeTotal += day.total;
                        cumulativeCount += day.count;
                        return {
                          date: day.date,
                          "Total Ventas": cumulativeTotal,
                          "Cant. Facturas": cumulativeCount,
                        };
                      });

                    return (
                      <AreaChart
                        className="h-72 mt-4"
                        data={chartData}
                        index="date"
                        categories={["Total Ventas", "Cant. Facturas"]}
                        colors={["amber", "blue"]}
                        valueFormatter={(number: number) =>
                          Intl.NumberFormat("us").format(number).toString()
                        }
                        yAxisWidth={60}
                        showAnimation={true}
                      />
                    );
                  })()}
                </div>
                <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-100 dark:border-blue-800">
                  <Flex>
                      <div>
                        <Text className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-300">Total General</Text>
                        <Metric className="text-xl font-black text-blue-900 dark:text-white">{formatCurrency(realized || 0)}</Metric>
                      </div>
                      <div className="text-right">
                        <Text className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-300">Total Facturas</Text>
                        <Metric className="text-xl font-black text-blue-900 dark:text-white">
                          {(dailySales || []).reduce((acc: number, d: DailySale) => acc + d.count, 0)}
                        </Metric>
                      </div>
                  </Flex>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex justify-end">
            <Button
              variant="secondary"
              onClick={onClose}
            >
              Cerrar
            </Button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
