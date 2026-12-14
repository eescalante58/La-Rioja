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
import { Ticket, X } from "lucide-react";
import MobileCardTable from "../MobileCardTable";
import type { LevelStudent, StudentCard } from "@/app/admin/dashboard-core";
import { useDrillDownData } from "./useDrillDownData";

interface StudentCardsModalProps {
  /** Alumno de "Asignación de Cartones por Nivel" cuyos cartones se listan. */
  student: LevelStudent;
  onClose: () => void;
}

/**
 * Modal de cartones asignados a un alumno. Carga sus datos al montarse.
 */
export default function StudentCardsModal({
  student,
  onClose,
}: StudentCardsModalProps) {
  const { data: studentCards, isLoading } = useDrillDownData<StudentCard[]>(
    "student-cards",
    `&studentId=${student.id}`,
    "Error al cargar cartones del alumno: ",
    onClose,
  );
  if (isLoading || !studentCards) return null;

  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel className="max-w-5xl w-full bg-gray-100 dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 dark:bg-blue-500/10 rounded-lg text-blue-600 dark:text-blue-400">
                <Ticket size={24} />
              </div>
              <div>
                <Title className="dark:text-white">
                  {student.name}
                </Title>
                <Text className="text-xs dark:text-slate-400">
                  ID Alumno: {student.id} — Nivel: {student.level}
                </Text>
              </div>
            </div>
            <Button
              variant="light"
              icon={X}
              onClick={onClose}
            />
          </div>

          <div className="max-h-[75vh] overflow-auto custom-scrollbar">
            <MobileCardTable className="sm:min-w-[800px] md:min-w-full">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>N° Cartón</TableHeaderCell>
                    <TableHeaderCell>Tipo</TableHeaderCell>
                    <TableHeaderCell>Estado</TableHeaderCell>
                    <TableHeaderCell>N° Factura</TableHeaderCell>
                    <TableHeaderCell>Jugador</TableHeaderCell>
                    <TableHeaderCell>Teléfono</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {studentCards.map((card, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-bold whitespace-nowrap">
                        {card.card_number}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{card.card_type}</TableCell>
                      <TableCell className="whitespace-nowrap">{card.card_status}</TableCell>
                      <TableCell className="whitespace-nowrap">{card.invoice_number || "—"}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{card.player_name || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{card.player_phone_number || "—"}</TableCell>
                    </TableRow>
                  ))}
                  {studentCards.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center italic py-8">
                        No hay cartones asignados a este alumno.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </MobileCardTable>
          </div>

          <div className="mt-8">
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
