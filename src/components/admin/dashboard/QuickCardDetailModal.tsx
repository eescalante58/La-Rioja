"use client";

import {
  Dialog,
  DialogPanel,
  Title,
  Text,
  Badge,
  Button,
} from "@tremor/react";
import { ArrowLeft, Ticket, X } from "lucide-react";
import type { SearchCardDetail } from "@/types/bingo";

interface QuickCardDetailModalProps {
  /** Cartón elegido en el buscador universal. */
  card: SearchCardDetail;
  onClose: () => void;
  /** Abre la consulta de la factura relacionada; devuelve `true` si se cargó. */
  onConsultInvoice: (invoiceNumber: string | number) => Promise<boolean>;
}

/**
 * Modal "Detalle del Cartón": consulta rápida de estado de un cartón
 * encontrado con el buscador, con enlace a su factura.
 */
export default function QuickCardDetailModal({
  card,
  onClose,
  onConsultInvoice,
}: QuickCardDetailModalProps) {
  return (
    <Dialog
      open
      onClose={onClose}
      static={true}
    >
      <div className="fixed inset-0 bg-black/50 sm:backdrop-blur-sm z-[100]" />
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
        <DialogPanel className="max-w-md w-full bg-white dark:bg-gray-950 p-4 sm:p-6 rounded-2xl sm:shadow-xl border border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-50 dark:bg-blue-500/10 rounded-lg text-blue-600 dark:text-blue-400">
                <Ticket size={24} />
              </div>
              <div>
                <Title className="dark:text-white uppercase tracking-tight">
                  Detalle del Cartón
                </Title>
                <Text className="text-xs">Consulta rápida de estado</Text>
              </div>
            </div>
            <Button
              variant="light"
              icon={X}
              onClick={onClose}
            />
          </div>

          {card && (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-gray-50 dark:bg-slate-900/50 p-4 rounded-xl border border-gray-100 dark:border-gray-800">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase font-bold text-gray-500">N° Cartón</span>
                  <span className="text-2xl font-black text-larioja-azul dark:text-white">#{card.card_number}</span>
                </div>
                <Badge size="xl" color={
                  card.card_status === 'Vendido' ? 'emerald' : 
                  card.card_status === 'Asignado' ? 'blue' : 'gray'
                }>
                  {card.card_status}
                </Badge>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div className="space-y-1">
                  <Text className="text-[10px] uppercase font-bold text-gray-400">Jugador / Cliente</Text>
                  <p className="font-bold text-gray-900 dark:text-white">{card.player_name || 'N/A'}</p>
                </div>
                
                {card.invoice_number && (
                  <div className="space-y-1">
                    <Text className="text-[10px] uppercase font-bold text-gray-400">Factura Relacionada</Text>
                    <button 
                      className="flex items-center gap-2 text-larioja-verde font-black hover:underline"
                      onClick={async () => {
                        const ok = await onConsultInvoice(card.invoice_number ?? "");
                        if (ok) onClose();
                      }}
                    >
                      #{card.invoice_number}
                      <ArrowLeft className="h-3 w-3 rotate-180" />
                    </button>
                  </div>
                )}

                <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex justify-between items-center text-xs">
                  <span className="text-gray-400 uppercase">Modalidad</span>
                  <span className="font-bold text-gray-700 dark:text-slate-300">{card.card_type}</span>
                </div>
              </div>
            </div>
          )}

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
