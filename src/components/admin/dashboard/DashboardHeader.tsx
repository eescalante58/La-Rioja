"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { Card, Title, Text, Badge } from "@tremor/react";
import { BookOpen, DollarSign, Search, Ticket } from "lucide-react";
import type { DashboardData } from "@/app/admin/dashboard-core";
import type { SearchResult } from "@/types/bingo";
import { useUniversalSearch } from "./useUniversalSearch";

// Dynamic imports for charts
const SalesProgressChart = dynamic(
  () => import("@/components/admin/SalesProgressChart"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[200px] w-full bg-slate-900/10 animate-pulse rounded-2xl" />
    ),
  },
);

const DailySalesChart = dynamic(
  () => import("@/components/admin/DailySalesChart"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[300px] w-full bg-slate-900/10 animate-pulse rounded-2xl" />
    ),
  },
);

const YearlySalesChart = dynamic(
  () => import("@/components/admin/YearlySalesChart"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[300px] w-full bg-slate-900/10 animate-pulse rounded-2xl" />
    ),
  },
);

interface DashboardHeaderProps {
  data: DashboardData;
  /** Se invoca al elegir un resultado del buscador (ya se limpió la búsqueda). */
  onSelectResult: (result: SearchResult) => void;
  /** Clic en la fecha del evento de "Avance de Ventas". */
  onEventDateDrillDown: () => void;
  /** Clic en la barra de avance de ventas (desglose por vendedor). */
  onManagerDrillDown: () => void;
  /** Clic en una barra del gráfico de ventas diarias. */
  onDateDrillDown: (date: string) => void;
}

/**
 * Encabezado del panel: título del evento, buscador universal, enlace al
 * manual y los tres gráficos (avance, ventas diarias y ventas por año).
 */
export default function DashboardHeader({
  data,
  onSelectResult,
  onEventDateDrillDown,
  onManagerDrillDown,
  onDateDrillDown,
}: DashboardHeaderProps) {
  const {
    searchQuery,
    setSearchQuery,
    searchResults,
    isSearching,
    showSearchResults,
    resetSearch,
  } = useUniversalSearch();

  return (
    <>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 border-b border-gray-100 dark:border-gray-800 pb-6 px-4 sm:px-0">
        <div className="flex-1">
          <Title className="text-xl sm:text-2xl font-black text-larioja-azul dark:text-white uppercase tracking-tight">
            {data.hasEvent ? data.eventName : "Sin Evento Configurado"}
          </Title>
          <Text className="text-xs sm:text-sm mt-1 text-gray-500 dark:text-gray-400">
            Resumen en tiempo real del progreso de ventas y actividad
            reciente.
          </Text>
        </div>

        {/* Buscador Universal */}
        <div className="relative w-full md:w-96 order-3 md:order-2 search-container">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              {isSearching ? (
                <div className="h-4 w-4 border-2 border-larioja-azul border-t-transparent animate-spin rounded-full" />
              ) : (
                <Search className="h-4 w-4 text-gray-400" />
              )}
            </div>
            <input
              type="text"
              className="block w-full pl-10 pr-3 py-2 border border-gray-200 dark:border-gray-800 rounded-xl leading-5 bg-white dark:bg-slate-900 text-gray-900 dark:text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-larioja-azul focus:border-larioja-azul sm:text-sm transition-all shadow-sm"
              placeholder="Buscar Factura o N° de Cartón..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {showSearchResults && searchResults.length > 0 && (
            <div className="absolute z-[100] mt-1 w-full bg-white dark:bg-slate-900 shadow-2xl rounded-xl border border-gray-200 dark:border-gray-800 max-h-96 overflow-y-auto overflow-x-hidden">
              <div className="p-2 space-y-1">
                {searchResults.map((result, idx) => (
                  <button
                    key={`${result.type}-${result.id}-${idx}`}
                    className="w-full flex flex-col items-start px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors text-left group"
                    onClick={() => {
                      resetSearch();
                      onSelectResult(result);
                    }}
                  >
                    <div className="flex items-center gap-2 w-full">
                      {result.type === "invoice" ? (
                        <DollarSign className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Ticket className="h-4 w-4 text-blue-500" />
                      )}
                      <span className="font-bold text-sm text-gray-900 dark:text-white group-hover:text-larioja-azul transition-colors">
                        {result.title}
                      </span>
                      <Badge size="xs" color={result.type === "invoice" ? "emerald" : "blue"} className="ml-auto">
                        {result.type === "invoice" ? "Factura" : "Cartón"}
                      </Badge>
                    </div>
                    <span className="text-xs font-medium text-gray-700 dark:text-slate-300 mt-1 uppercase">
                      {result.subtitle}
                    </span>
                    <span className="text-[10px] text-gray-500 dark:text-slate-400">
                      {result.details}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {showSearchResults && searchResults.length === 0 && searchQuery.length >= 2 && (
             <div className="absolute z-[100] mt-1 w-full bg-white dark:bg-slate-900 shadow-xl rounded-xl border border-gray-200 dark:border-gray-800 p-4 text-center">
                <Text className="text-sm italic text-gray-500">No se encontraron resultados para "{searchQuery}"</Text>
             </div>
          )}
        </div>

        <Link
          href="/admin/manual"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-gray-200 dark:border-gray-800 rounded-xl text-larioja-azul dark:text-blue-400 font-bold text-sm shadow-sm hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors order-2 md:order-3"
        >
          <BookOpen size={18} />
          <span>Manual de Usuario</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-6xl mx-auto px-4 sm:px-0">
        {data.hasEvent ? (
          <>
            <SalesProgressChart
              eventName={data.eventName || ""}
              eventDate={data.eventDate || null}
              onDateDrillDown={onEventDateDrillDown}
              goal={data.goal || 0}
              realized={data.realized || 0}
              percentage={data.percentage || 0}
              onDrillDown={onManagerDrillDown}
            />
            <DailySalesChart
              data={data.dailySales || []}
              onDrillDown={onDateDrillDown}
            />
            <div className="lg:col-span-2">
              <YearlySalesChart data={data.yearlySales || []} />
            </div>
          </>
        ) : (
          <Card className="lg:col-span-2 p-12 text-center border-dashed border-2 border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-slate-900/10">
            <Text className="italic text-gray-400">
              No hay un evento predeterminado configurado para el dashboard.
              Configúralo en los ajustes de la empresa.
            </Text>
          </Card>
        )}
      </div>
    </>
  );
}
