"use client";

import React, { useState } from "react";
import {
  Card,
  Title,
  Text,
  Flex,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
} from "@tremor/react";
import { MinusSquare, PlusSquare } from "lucide-react";
import type { CardPriceSummary } from "@/app/admin/dashboard-core";
import { formatCurrency } from "./format";

interface CardPriceSummaryCardProps {
  /** Cartones Vendido/Donado agrupados por precio de venta (`sales_price`). */
  cardPriceSummary: CardPriceSummary[];
}

/**
 * Tarjeta "Resumen por Precio de Cartón": subtotal por precio con filas de
 * estado desplegables y total general.
 */
export default function CardPriceSummaryCard({
  cardPriceSummary,
}: CardPriceSummaryCardProps) {
  const [expandedCardPrices, setExpandedCardPrices] = useState<Set<string>>(
    new Set(),
  );

  const toggleCardPrice = (key: string) => {
    setExpandedCardPrices((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-0">
      <Card className="border-gray-200 dark:border-gray-800 bg-white dark:bg-black">
        <Title className="text-sm font-bold uppercase tracking-wider text-larioja-azul dark:text-white mb-1">
          Resumen por Precio de Cartón
        </Title>
        <Text className="text-xs dark:text-slate-400 mb-4">
          Cartones vendidos y donados del evento actual agrupados por
          precio de venta.
        </Text>
        <Table className="dash-compact-table">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Precio / Estado</TableHeaderCell>
              <TableHeaderCell className="text-right">
                N° Cartones
              </TableHeaderCell>
              <TableHeaderCell className="text-right">
                Total (sales_price)
              </TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(() => {
              const byPrice = new Map<number, CardPriceSummary[]>();
              for (const row of cardPriceSummary) {
                const list = byPrice.get(row.sales_price) || [];
                list.push(row);
                byPrice.set(row.sales_price, list);
              }
              const grand = cardPriceSummary.reduce(
                (acc, r) => ({
                  count: acc.count + r.count,
                  total: acc.total + r.total,
                }),
                { count: 0, total: 0 },
              );
              return (
                <>
                  {[...byPrice.entries()].map(([price, rows]) => {
                    const sub = rows.reduce(
                      (acc, r) => ({
                        count: acc.count + r.count,
                        total: acc.total + r.total,
                      }),
                      { count: 0, total: 0 },
                    );
                    const key = String(price);
                    const isExpanded = expandedCardPrices.has(key);
                    return (
                      <React.Fragment key={key}>
                        <TableRow className="bg-gray-50/50 dark:bg-slate-900/30">
                          <TableCell className="font-bold">
                            <Flex justifyContent="start" className="gap-2">
                              <button
                                onClick={() => toggleCardPrice(key)}
                                className="text-gray-500 hover:text-larioja-azul transition-colors"
                              >
                                {isExpanded ? (
                                  <MinusSquare size={18} />
                                ) : (
                                  <PlusSquare size={18} />
                                )}
                              </button>
                              <span className="text-larioja-azul dark:text-blue-400">
                                {formatCurrency(price)}
                              </span>
                            </Flex>
                          </TableCell>
                          <TableCell className="text-right font-bold">
                            {sub.count}
                          </TableCell>
                          <TableCell className="text-right font-bold">
                            {formatCurrency(sub.total)}
                          </TableCell>
                        </TableRow>
                        {isExpanded &&
                          rows.map((row, idx) => (
                            <TableRow
                              key={idx}
                              className="hover:bg-gray-50 dark:hover:bg-slate-800/50"
                            >
                              <TableCell className="pl-12 text-sm text-gray-600 dark:text-slate-300 italic">
                                {row.card_status}
                              </TableCell>
                              <TableCell className="text-right text-sm text-gray-500">
                                {row.count}
                              </TableCell>
                              <TableCell className="text-right text-sm text-gray-500 font-medium">
                                {row.total > 0
                                  ? formatCurrency(row.total)
                                  : "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                      </React.Fragment>
                    );
                  })}
                  <TableRow className="bg-larioja-azul/10 dark:bg-blue-900/30">
                    <TableCell
                      className="font-black text-larioja-azul dark:text-white"
                    >
                      TOTAL GENERAL
                    </TableCell>
                    <TableCell className="text-right font-black text-larioja-azul dark:text-white">
                      {grand.count}
                    </TableCell>
                    <TableCell className="text-right font-black text-larioja-azul dark:text-white">
                      {formatCurrency(grand.total)}
                    </TableCell>
                  </TableRow>
                </>
              );
            })()}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
