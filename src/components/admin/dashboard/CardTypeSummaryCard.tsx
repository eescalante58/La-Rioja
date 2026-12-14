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
import type { CardTypeSummary } from "@/app/admin/dashboard-core";
import { formatCurrency } from "./format";

interface CardTypeSummaryCardProps {
  /** Cartones del evento agrupados por tipo y estado. */
  cardTypeSummary: CardTypeSummary[];
}

/**
 * Tarjeta "Resumen por Tipo de Cartón": subtotal por tipo con filas de
 * estado desplegables y total general.
 */
export default function CardTypeSummaryCard({
  cardTypeSummary,
}: CardTypeSummaryCardProps) {
  const [expandedCardTypes, setExpandedCardTypes] = useState<Set<string>>(
    new Set(),
  );

  const toggleCardType = (cardType: string) => {
    setExpandedCardTypes((prev) => {
      const next = new Set(prev);
      if (next.has(cardType)) {
        next.delete(cardType);
      } else {
        next.add(cardType);
      }
      return next;
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-0">
      <Card className="border-gray-200 dark:border-gray-800 bg-white dark:bg-black">
        <Title className="text-sm font-bold uppercase tracking-wider text-larioja-azul dark:text-white mb-1">
          Resumen por Tipo de Cartón
        </Title>
        <Text className="text-xs dark:text-slate-400 mb-4">
          Cartones del evento actual agrupados por tipo y estado.
        </Text>
        <Table className="dash-compact-table">
          <TableHead>
            <TableRow>
              <TableHeaderCell>Tipo / Estado</TableHeaderCell>
              <TableHeaderCell className="text-right">
                N° Cartones
              </TableHeaderCell>
              <TableHeaderCell className="text-right">
                Venta (sales_price)
              </TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(() => {
              const byType = new Map<string, CardTypeSummary[]>();
              for (const row of cardTypeSummary) {
                const list = byType.get(row.card_type) || [];
                list.push(row);
                byType.set(row.card_type, list);
              }
              const grand = cardTypeSummary.reduce(
                (acc, r) => ({
                  count: acc.count + r.count,
                  total: acc.total + r.total,
                }),
                { count: 0, total: 0 },
              );
              return (
                <>
                  {[...byType.entries()].map(([type, rows]) => {
                    const sub = rows.reduce(
                      (acc, r) => ({
                        count: acc.count + r.count,
                        total: acc.total + r.total,
                      }),
                      { count: 0, total: 0 },
                    );
                    const isExpanded = expandedCardTypes.has(type);
                    return (
                      <React.Fragment key={type}>
                        <TableRow className="bg-gray-50/50 dark:bg-slate-900/30">
                          <TableCell className="font-bold">
                            <Flex justifyContent="start" className="gap-2">
                              <button
                                onClick={() => toggleCardType(type)}
                                className="text-gray-500 hover:text-larioja-azul transition-colors"
                              >
                                {isExpanded ? (
                                  <MinusSquare size={18} />
                                ) : (
                                  <PlusSquare size={18} />
                                )}
                              </button>
                              <span className="text-larioja-azul dark:text-blue-400">
                                {type}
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
