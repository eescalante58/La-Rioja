"use client";

import { useEffect, useState } from "react";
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
import { ClipboardList, Search, Smartphone, X } from "lucide-react";
import MobileCardTable from "../MobileCardTable";
import type { RegisteredCard } from "@/app/admin/dashboard-core";
import { dashApi, type DashApiResponse } from "./dashboard-api";
import { useDrillDownData } from "./useDrillDownData";

interface RegisteredCardsModalProps {
  /** Registros que llegaron por Realtime desde la última carga del panel. */
  reportedDelta: number;
  onClose: () => void;
}

/**
 * Modal "Cartones Reportados": registros del formulario público /registro.
 * Carga sus datos al montarse y, mientras está abierto, refresca la lista
 * con debounce de 1,5 s cuando `reportedDelta` cambia.
 */
export default function RegisteredCardsModal({
  reportedDelta,
  onClose,
}: RegisteredCardsModalProps) {
  const {
    data: registeredCards,
    setData: setRegisteredCards,
    isLoading,
  } = useDrillDownData<RegisteredCard[]>(
    "registered-cards",
    "",
    "Error al cargar cartones reportados: ",
    onClose,
  );
  /** Filtro del modal de reportados: folio, cartón, asistente o teléfono. */
  const [registeredSearch, setRegisteredSearch] = useState("");

  // Con el modal de reportados abierto, los INSERTs en vivo refrescan la
  // lista con debounce: durante la ráfaga los eventos llegan de a decenas
  // por segundo y se agrupan en una sola consulta cada ~1.5s.
  useEffect(() => {
    if (isLoading || reportedDelta === 0) return;
    const t = setTimeout(async () => {
      const res = await dashApi<DashApiResponse<RegisteredCard[]>>(
        "registered-cards",
      );
      if (res.success && res.data) setRegisteredCards(res.data);
    }, 1500);
    return () => clearTimeout(t);
  }, [reportedDelta, isLoading, setRegisteredCards]);

  if (isLoading || !registeredCards) return null;

  /** Reportados filtrados por folio, cartón, asistente o teléfono. */
  const filteredRegistered = registeredCards.filter((card) => {
    const q = registeredSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(card.id).includes(q) ||
      String(card.card_number).includes(q) ||
      (card.player_name || "").toLowerCase().includes(q) ||
      (card.player_phone_number || "").toLowerCase().includes(q)
    );
  });

  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel className="max-w-4xl w-full bg-white dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800 max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between mb-6 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-violet-50 dark:bg-violet-500/10 rounded-lg text-violet-600 dark:text-violet-400">
                <ClipboardList size={24} />
              </div>
              <div>
                <Title className="dark:text-white uppercase tracking-tight">
                  Cartones Reportados
                </Title>
                <Text className="text-xs">
                  Registros del formulario público /registro
                </Text>
              </div>
            </div>
            <Button
              variant="light"
              icon={X}
              onClick={onClose}
            />
          </div>

          {/* Búsqueda: folio, número de cartón, asistente o teléfono */}
          <div className="relative mb-4 flex-shrink-0">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input
              type="text"
              value={registeredSearch}
              onChange={(e) => setRegisteredSearch(e.target.value)}
              placeholder="Buscar por folio, cartón, nombre o teléfono…"
              className="block w-full pl-10 pr-3 py-2 border border-gray-200 dark:border-gray-800 rounded-xl bg-white dark:bg-slate-900 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-larioja-azul"
            />
          </div>

          <div className="flex-1 overflow-auto pr-1 custom-scrollbar">
            <MobileCardTable className="sm:min-w-[640px] md:min-w-full">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Folio</TableHeaderCell>
                    <TableHeaderCell>Cartón</TableHeaderCell>
                    <TableHeaderCell>Asistente</TableHeaderCell>
                    <TableHeaderCell>Teléfono</TableHeaderCell>
                    <TableHeaderCell>Tómbola</TableHeaderCell>
                    <TableHeaderCell>Estado</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredRegistered.map((card) => (
                    <TableRow key={card.id}>
                      <TableCell className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        #{card.id}
                      </TableCell>
                      <TableCell className="font-bold text-larioja-azul dark:text-blue-400">
                        #{card.card_number}
                      </TableCell>
                      <TableCell className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[200px]">
                        {card.player_name}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                          <Smartphone size={14} />
                          {card.player_phone_number}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                        {card.wheel_name}
                      </TableCell>
                      <TableCell>
                        <Badge
                          size="xs"
                          color={card.is_winner ? "amber" : "emerald"}
                        >
                          {card.is_winner ? "Ganador" : "En juego"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredRegistered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center italic py-8">
                        {registeredCards.length === 0
                          ? "Aún no hay cartones reportados para este evento."
                          : "Ningún registro coincide con la búsqueda."}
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
