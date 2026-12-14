"use client";

import {
  Card,
  Title,
  Text,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
} from "@tremor/react";
import type { TopCustomer } from "@/app/admin/dashboard-core";
import { formatCurrency } from "./format";

interface TopCustomersCardProps {
  /** Ranking de clientes por cartones comprados. */
  topCustomers: TopCustomer[];
  /** Clic en el nombre de un cliente (abre sus facturas). */
  onCustomerClick: (customerName: string) => void;
}

/**
 * Tarjeta "Clientes con más Cartones": ranking con enlace al detalle de
 * facturas de cada cliente.
 */
export default function TopCustomersCard({
  topCustomers,
  onCustomerClick,
}: TopCustomersCardProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-0">
      <Card className="border-gray-200 dark:border-gray-800 bg-white dark:bg-black p-0 overflow-hidden shadow-md">
        <div className="bg-larioja-azul py-3 px-4 text-center">
          <Title className="text-white font-bold text-lg uppercase tracking-wider">
            Clientes con más Cartones
          </Title>
        </div>
        <div className="px-4 py-2 bg-white dark:bg-black border-b border-gray-100 dark:border-gray-800">
          <Text className="text-xs font-bold text-larioja-azul dark:text-blue-400">
            Click en el nombre del cliente para ver el detalle de sus
            facturas.
          </Text>
        </div>
        <div className="overflow-x-auto">
          <Table className="dash-compact-table">
            <TableHead>
              <TableRow className="bg-[#d9e1f2] dark:bg-slate-800/80">
                <TableHeaderCell className="text-black dark:text-white font-bold w-12">
                  #
                </TableHeaderCell>
                <TableHeaderCell className="text-black dark:text-white font-bold">
                  Cliente
                </TableHeaderCell>
                <TableHeaderCell className="text-black dark:text-white font-bold text-right">
                  Cartones
                </TableHeaderCell>
                <TableHeaderCell className="text-black dark:text-white font-bold text-right">
                  Valor Cartones
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {topCustomers.map((c: TopCustomer, idx: number) => (
                <TableRow key={c.customer_name}>
                  <TableCell className="text-gray-500">{idx + 1}</TableCell>
                  <TableCell>
                    <button
                      type="button"
                      className="font-bold text-left hover:text-larioja-verde hover:underline transition-colors"
                      onClick={() =>
                        onCustomerClick(c.customer_name)
                      }
                    >
                      {c.customer_name}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">{c.cards}</TableCell>
                  <TableCell className="text-right text-larioja-azul dark:text-larioja-amarillo font-bold">
                    {formatCurrency(c.amount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
