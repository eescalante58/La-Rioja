"use client";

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
import { Smartphone, Users, X } from "lucide-react";
import MobileCardTable from "../MobileCardTable";
import type { Customer } from "@/app/admin/dashboard-core";
import { useDrillDownData } from "./useDrillDownData";

interface CustomerListModalProps {
  onClose: () => void;
}

/**
 * Modal "Clientes Registrados": base de datos promocional (nombre y
 * teléfono). Carga sus datos al montarse.
 */
export default function CustomerListModal({ onClose }: CustomerListModalProps) {
  const { data: customerList, isLoading } = useDrillDownData<Customer[]>(
    "customers",
    "",
    "Error al cargar clientes: ",
    onClose,
  );
  if (isLoading || !customerList) return null;

  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel className="max-w-2xl w-full bg-white dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between mb-6 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-50 dark:bg-emerald-500/10 rounded-lg text-emerald-600 dark:text-emerald-400">
                <Users size={24} />
              </div>
              <div>
                <Title className="dark:text-white uppercase tracking-tight">
                  Clientes Registrados
                </Title>
                <Text className="text-xs">Base de datos promocional</Text>
              </div>
            </div>
            <Button
              variant="light"
              icon={X}
              onClick={onClose}
            />
          </div>

          <div className="flex-1 overflow-auto pr-1 custom-scrollbar">
            <MobileCardTable className="sm:min-w-[400px] md:min-w-full">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Nombre del Cliente</TableHeaderCell>
                    <TableHeaderCell>Número de Teléfono</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {customerList.map((customer) => (
                    <TableRow key={customer.id}>
                      <TableCell className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[200px]">
                        {customer.customer_name}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                          <Smartphone size={14} />
                          {customer.phone_number}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {customerList.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={2} className="text-center italic py-8">
                        No hay clientes registrados aún.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </MobileCardTable>
          </div>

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
