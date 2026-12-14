"use client";

import {
  Card,
  Title,
  Text,
  Grid,
  Metric,
  Flex,
  Badge,
} from "@tremor/react";
import {
  FileEdit,
  Users,
  Ticket,
  TrendingUp,
  MessageSquare,
  ClipboardList,
} from "lucide-react";
import type {
  DashboardData,
  RecentContact,
  RecentInvoice,
} from "@/app/admin/dashboard-core";
import { formatCurrency } from "./format";

interface ActivityPanelProps {
  data: DashboardData;
  /** Registros de /registro llegados por Realtime desde la última carga. */
  reportedDelta: number;
  /** Clic en "Clientes Registrados". */
  onCustomerListClick: () => void;
  /** Clic en "Cartones Reportados". */
  onRegisteredClick: () => void;
  /** Clic en "Venta Realizada". */
  onRealizedClick: () => void;
  /** Clic en una factura de la actividad reciente; devuelve `true` si se abrió. */
  onConsultInvoice: (invoiceNumber: string | number) => Promise<boolean>;
}

/**
 * Panel "Resumen de Actividad y Estadísticas": tarjetas de estadísticas
 * generales (algunas abren su detalle) y lista de actividad reciente.
 */
export default function ActivityPanel({
  data,
  reportedDelta,
  onCustomerListClick,
  onRegisteredClick,
  onRealizedClick,
  onConsultInvoice,
}: ActivityPanelProps) {
  const stats = [
    {
      title: "Secciones CMS",
      metric: data.stats?.cmsCount?.toString() || "0",
      icon: FileEdit,
      color: "blue",
    },
    {
      title: "Clientes Registrados",
      metric: data.stats?.customersCount?.toString() || "0",
      icon: Users,
      color: "emerald",
      onClick: (data.userLevel ?? 0) >= 4 ? onCustomerListClick : undefined,
    },
    {
      // Cartones auto-registrados por asistentes en /registro.
      // reportedDelta suma en vivo los INSERTs recibidos por Realtime.
      title: "Cartones Reportados",
      metric: (
        (data.stats?.reportedCardsCount || 0) + reportedDelta
      ).toString(),
      icon: ClipboardList,
      color: "violet",
      onClick: (data.userLevel ?? 0) >= 4 ? onRegisteredClick : undefined,
    },
    {
      title: "Venta Realizada",
      metric: new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(data.realized || 0),
      icon: Ticket,
      color: "amber",
      onClick: (data.userLevel ?? 0) >= 4 ? onRealizedClick : undefined,
    },
    {
      title: "Cumplimiento Meta",
      metric: `${data.percentage?.toFixed(1) || 0}%`,
      icon: TrendingUp,
      color: "rose",
    },
  ];

  return (
    <section className="space-y-6 pt-6 border-t border-gray-100 dark:border-gray-800">
      <div className="px-4 sm:px-0">
        <Title className="text-xl font-black text-larioja-azul dark:text-white uppercase tracking-tight">
          Resumen de Actividad y Estadísticas
        </Title>
        <Text className="text-xs sm:text-sm mt-1 text-gray-500 dark:text-gray-400">
          Estadísticas generales de la plataforma para {data.companyName}.
        </Text>
      </div>

      <Grid
        numItems={1}
        numItemsSm={2}
        numItemsLg={4}
        className="gap-6 px-4 sm:px-0"
      >
        {stats.map((item) => (
          <Card
            key={item.title}
            className={`border-gray-200 dark:border-gray-800 shadow-sm sm:shadow-md ${item.onClick ? "cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors" : ""}`}
            onClick={item.onClick}
          >
            <Flex justifyContent="start" className="gap-4">
              <div
                className={`p-3 rounded-xl bg-${item.color}-50/50 dark:bg-${item.color}-500/10`}
              >
                <item.icon
                  className={`text-${item.color}-600 dark:text-${item.color}-400`}
                  size={20}
                />
              </div>
              <div>
                <Text className="text-xs font-black uppercase text-larioja-azul dark:text-blue-300 tracking-wider">
                  {item.title}
                </Text>
                <Metric className="text-xl font-black dark:text-white">
                  {item.metric}
                </Metric>
              </div>
            </Flex>
          </Card>
        ))}
      </Grid>

      <div className="px-4 sm:px-0">
        <Card className="border-gray-200 dark:border-gray-800 shadow-sm sm:shadow-md">
          <Title className="dark:text-white">Actividad Reciente</Title>
          <Text className="dark:text-slate-400">
            Últimas interacciones registradas.
          </Text>
          <div className="mt-6 space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {(() => {
              const recentActivities = [
                ...(data.recentInvoices || []).map((inv: RecentInvoice) => ({
                  type: "invoice" as const,
                  id: inv.id || inv.invoice_number,
                  invoice_number: inv.invoice_number,
                  customer_name: inv.customer_name,
                  cards_number: inv.cards_number,
                  total_amount: inv.total_amount,
                  status: inv.status,
                  date: inv.created_at || inv.invoice_date,
                })),
                ...(data.recentContacts || []).map((contact: RecentContact) => ({
                  type: "contact" as const,
                  id: contact.id,
                  name: contact.name,
                  date: contact.created_at,
                })),
              ].sort(
                (a, b) => new Date(b.date ?? 0).getTime() - new Date(a.date ?? 0).getTime(),
              );

              if (recentActivities.length === 0) {
                return (
                  <div className="py-8 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-2xl">
                    <Text className="italic text-gray-400">
                      No hay actividad reciente registrada.
                    </Text>
                  </div>
                );
              }

              return recentActivities.map((activity) => {
                if (activity.type === "invoice") {
                  return (
                    <Flex
                      key={`invoice-${activity.id}`}
                      className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-800/40 hover:border-emerald-200 dark:hover:border-emerald-700 transition-all cursor-pointer group"
                      onClick={() => void onConsultInvoice(activity.invoice_number)}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-lg text-emerald-600 dark:text-emerald-400 shrink-0">
                          <Ticket size={18} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Text className="font-bold text-gray-900 dark:text-slate-100 text-sm">
                              Factura #{activity.invoice_number}
                            </Text>
                            <span className="text-xs text-gray-400">•</span>
                            <Text className="text-xs sm:text-sm font-medium text-gray-700 dark:text-slate-300 truncate">
                              {activity.customer_name}
                            </Text>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                            <span className="font-medium text-gray-600 dark:text-gray-300">
                              {activity.cards_number} {activity.cards_number === 1 ? "cartón" : "cartones"}
                            </span>
                            <span>•</span>
                            <span>
                              {activity.date ? new Date(activity.date).toLocaleString() : ""}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <Text className="font-bold text-emerald-600 dark:text-emerald-400 text-sm sm:text-base">
                          {formatCurrency(activity.total_amount)}
                        </Text>
                        <Badge
                          color="emerald"
                          size="xs"
                          className="dark:bg-emerald-500/10 dark:text-emerald-400 border-none mt-0.5"
                        >
                          Venta
                        </Badge>
                      </div>
                    </Flex>
                  );
                }

                return (
                  <Flex
                    key={`contact-${activity.id}`}
                    className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-800/50 hover:border-blue-200 dark:hover:border-blue-700 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-100 dark:bg-blue-500/20 rounded-lg text-blue-600 dark:text-blue-400 shrink-0">
                        <MessageSquare size={16} />
                      </div>
                      <div>
                        <Text className="font-semibold text-gray-900 dark:text-slate-200 text-sm">
                          Nuevo mensaje: {activity.name}
                        </Text>
                        <Text className="text-xs dark:text-slate-500">
                          {activity.date ? new Date(activity.date).toLocaleString() : ""}
                        </Text>
                      </div>
                    </div>
                    <Badge
                      color="blue"
                      size="xs"
                      className="dark:bg-blue-500/10 dark:text-blue-400 border-none"
                    >
                      Web
                    </Badge>
                  </Flex>
                );
              });
            })()}
          </div>
        </Card>
      </div>
    </section>
  );
}
