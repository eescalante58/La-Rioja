"use client";

import React, { useState } from "react";
import {
  Card,
  Title,
  Text,
  Button,
  Flex,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
} from "@tremor/react";
import { FileText, MinusSquare, PlusSquare } from "lucide-react";
import type { LevelAssignment, LevelStudent } from "@/app/admin/dashboard-core";
import { formatCurrency } from "./format";

interface LevelAssignmentCardProps {
  /** Asignación de cartones agrupada por nivel (con sus alumnos). */
  assignmentByLevel: LevelAssignment[];
  /** Clic en el nombre de un alumno (abre sus cartones). */
  onStudentClick: (student: LevelStudent) => void;
  /** Clic en "No Vendidos" (abre el informe de cartones sin vender). */
  onOpenUnsoldReport: () => void;
}

/**
 * Tarjeta "Asignación de Cartones por Nivel": subtotales por nivel con
 * filas de alumnos desplegables y total general.
 */
export default function LevelAssignmentCard({
  assignmentByLevel,
  onStudentClick,
  onOpenUnsoldReport,
}: LevelAssignmentCardProps) {
  const [expandedLevels, setExpandedLevels] = useState<Set<string>>(new Set());

  const toggleLevel = (levelName: string) => {
    setExpandedLevels((prev) => {
      const next = new Set(prev);
      if (next.has(levelName)) {
        next.delete(levelName);
      } else {
        next.add(levelName);
      }
      return next;
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-0">
      <Card className="border-gray-200 dark:border-gray-800 bg-white dark:bg-black p-0 overflow-hidden shadow-md">
        <div className="bg-[#8ec34b] py-3 px-4 text-center">
          <Title className="text-white font-bold text-lg uppercase tracking-wider">
            Asignación de Cartones por Nivel
          </Title>
        </div>
        <div className="px-4 py-2 bg-white dark:bg-black border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3">
          <Text className="text-xs font-bold text-larioja-azul dark:text-blue-400">
            Click en el nombre del alumno para consultar detalle de
            cartones asignados.
          </Text>
          <Button
            size="xs"
            variant="secondary"
            icon={FileText}
            color="indigo"
            onClick={onOpenUnsoldReport}
            tooltip="Informe de cartones asignados que aún no se han vendido (CSV/PDF)"
          >
            No Vendidos
          </Button>
        </div>
        <div className="overflow-x-auto">
          {/* En celular: encabezados cortos (el texto completo queda en
              `title`) y variante --tight para que las 5 columnas quepan. */}
          <Table className="dash-compact-table dash-compact-table--tight">
            <TableHead>
              <TableRow className="bg-[#d9e1f2] dark:bg-slate-800/80">
                <TableHeaderCell className="text-black dark:text-white font-bold">
                  Nivel
                </TableHeaderCell>
                <TableHeaderCell
                  title="Cant. Cartones"
                  className="text-black dark:text-white font-bold text-right"
                >
                  <span className="sm:hidden">Cart.</span>
                  <span className="hidden sm:inline">Cant. Cartones</span>
                </TableHeaderCell>
                <TableHeaderCell
                  title="Valor Asignado Alumno"
                  className="text-black dark:text-white font-bold text-right"
                >
                  <span className="sm:hidden">Asignado</span>
                  <span className="hidden sm:inline">Valor Asignado Alumno</span>
                </TableHeaderCell>
                <TableHeaderCell
                  title="Vendido/Asignado"
                  className="text-black dark:text-white font-bold text-right"
                >
                  <span className="sm:hidden">Vendido</span>
                  <span className="hidden sm:inline">Vendido/Asignado</span>
                </TableHeaderCell>
                <TableHeaderCell
                  title="% Cumplimiento"
                  className="text-black dark:text-white font-bold text-right"
                >
                  <span className="sm:hidden">%</span>
                  <span className="hidden sm:inline">% Cumplimiento</span>
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {assignmentByLevel.map((lvl) => {
                const levelPercentage = lvl.subtotal_assigned > 0 
                  ? (lvl.subtotal_sold / lvl.subtotal_assigned) * 100 
                  : 0;
                
                return (
                  <React.Fragment key={lvl.level}>
                    <TableRow className="bg-gray-50/50 dark:bg-slate-900/30">
                      <TableCell className="font-bold">
                        <Flex justifyContent="start" className="gap-2">
                          <button
                            onClick={() => toggleLevel(lvl.level)}
                            className="text-gray-500 hover:text-larioja-azul transition-colors"
                          >
                            {expandedLevels.has(lvl.level) ? (
                              <MinusSquare size={18} />
                            ) : (
                              <PlusSquare size={18} />
                            )}
                          </button>
                          <span className="text-larioja-azul dark:text-blue-400">
                            {lvl.level}
                          </span>
                        </Flex>
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {lvl.subtotal_cards}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatCurrency(lvl.subtotal_assigned)}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {formatCurrency(lvl.subtotal_sold)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-larioja-azul dark:text-larioja-amarillo">
                        {levelPercentage.toFixed(1)}%
                      </TableCell>
                    </TableRow>
                    {expandedLevels.has(lvl.level) &&
                      lvl.students.map((student: LevelStudent, idx: number) => {
                        const studentPercentage = student.assigned > 0 
                          ? (student.sold / student.assigned) * 100 
                          : 0;
                        
                        return (
                          <TableRow
                            key={idx}
                            className="hover:bg-gray-50 dark:hover:bg-slate-800/50"
                          >
                            <TableCell className="pl-12 text-sm">
                              <button
                                onClick={() => onStudentClick(student)}
                                className="text-gray-600 dark:text-slate-300 font-medium hover:text-larioja-verde hover:underline text-left"
                              >
                                {student.name}
                              </button>
                            </TableCell>
                            <TableCell className="text-right text-sm text-gray-500">
                              {student.card_count}
                            </TableCell>
                            <TableCell className="text-right text-sm text-gray-500">
                              {formatCurrency(student.assigned)}
                            </TableCell>
                            <TableCell className="text-right text-sm text-gray-500">
                              {student.sold > 0
                                ? formatCurrency(student.sold)
                                : "—"}
                            </TableCell>
                            <TableCell className="text-right text-xs text-gray-400 font-medium italic">
                              {studentPercentage.toFixed(1)}%
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </React.Fragment>
                );
              })}
              {(() => {
                const grandAssigned = assignmentByLevel.reduce((acc, l) => acc + l.subtotal_assigned, 0);
                const grandSold = assignmentByLevel.reduce((acc, l) => acc + l.subtotal_sold, 0);
                const grandPercentage = grandAssigned > 0 ? (grandSold / grandAssigned) * 100 : 0;

                return (
                  <TableRow className="bg-[#d9e1f2] dark:bg-slate-800/80">
                    <TableCell className="font-bold text-black dark:text-white">
                      Total general
                    </TableCell>
                    <TableCell className="text-right font-bold text-black dark:text-white">
                      {assignmentByLevel.reduce(
                        (acc, l) => acc + l.subtotal_cards,
                        0,
                      )}
                    </TableCell>
                    <TableCell className="text-right font-bold text-black dark:text-white">
                      {formatCurrency(grandAssigned)}
                    </TableCell>
                    <TableCell className="text-right font-bold text-black dark:text-white">
                      {formatCurrency(grandSold)}
                    </TableCell>
                    <TableCell className="text-right font-black text-larioja-azul dark:text-white">
                      {grandPercentage.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                );
              })()}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
