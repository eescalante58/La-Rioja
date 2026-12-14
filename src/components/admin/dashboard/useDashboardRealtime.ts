import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { createClient } from "@/lib/supabase/client";
import type { DashboardData } from "@/app/admin/dashboard-core";
import { dashApi } from "./dashboard-api";

interface UseDashboardRealtimeOptions {
  /** Empresa seleccionada: filtra las tablas con `company_id` y nombra el canal. */
  companyId?: string;
  /** Setter del estado `data` del panel; se actualiza con cada refresco. */
  setData: Dispatch<SetStateAction<DashboardData>>;
  /** Se invoca tras cada refresco para recargar los resúmenes del panel. */
  onRefreshed: () => void;
}

/**
 * Suscribe el panel al canal Realtime de Supabase y refresca `data` con
 * debounce (la ráfaga de eventos se agrupa en un solo refresco cada ~1 s).
 *
 * Los INSERT de `wheels_presents_cards` (registros de /registro) no
 * disparan refetch: solo suman al `reportedDelta` devuelto, que se reinicia
 * cuando llega el conteo fresco. Al desmontar limpia el canal y el timer.
 *
 * @returns `reportedDelta`: registros llegados por Realtime desde la última carga.
 */
export function useDashboardRealtime({
  companyId,
  setData,
  onRefreshed,
}: UseDashboardRealtimeOptions) {
  /** Registros que llegaron por Realtime desde la última carga: se suman
      al conteo sin disparar un refetch por cada INSERT de la ráfaga. */
  const [reportedDelta, setReportedDelta] = useState(0);

  const onRefreshedRef = useRef(onRefreshed);
  useEffect(() => {
    onRefreshedRef.current = onRefreshed;
  });

  useEffect(() => {
    const supabase = createClient();

    // Function to refresh data from server
    const refreshData = async () => {
      console.log("Realtime update detected, refreshing dashboard data...");
      const newData = await dashApi<DashboardData>("data");
      if (newData.success) {
        setData(newData);
        // El conteo fresco ya incluye los INSERTs recibidos: reset del delta
        setReportedDelta(0);
      }
      onRefreshedRef.current();
    };

    /** Debounce: la ráfaga realtime agrupa refrescos en uno cada ~1s. */
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refreshData, 1000);
    };

    // Consolidated realtime channel for the dashboard
    const channel = supabase.channel(
      `realtime_dashboard_${companyId || "global"}`,
    );

    // 1. Subscribe to changes in invoices table (filtered by company)
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "invoices",
        filter: companyId ? `company_id=eq.${companyId}` : undefined,
      },
      () => scheduleRefresh(),
    );

    // 2. Subscribe to changes in site_content table (global)
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "site_content",
      },
      () => scheduleRefresh(),
    );

    // 3. Subscribe to changes in customer_phone_number table (filtered by company)
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "customer_phone_number",
        filter: companyId ? `company_id=eq.${companyId}` : undefined,
      },
      () => scheduleRefresh(),
    );

    // 4. Subscribe to changes in events table (filtered by company)
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "events",
        filter: companyId ? `company_id=eq.${companyId}` : undefined,
      },
      () => scheduleRefresh(),
    );

    // 5. Subscribe to changes in contact_submissions table (global)
    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "contact_submissions",
      },
      () => scheduleRefresh(),
    );

    // 6. Registros de /registro (Participantes): el INSERT solo mueve el
    // contador — durante la ráfaga del evento no conviene un refetch
    // completo del dashboard por cada cartón registrado.
    channel.on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "wheels_presents_cards",
        filter: companyId ? `company_id=eq.${companyId}` : undefined,
      },
      () => setReportedDelta((d) => d + 1),
    );

    channel.subscribe();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [companyId, setData]);

  return { reportedDelta };
}
