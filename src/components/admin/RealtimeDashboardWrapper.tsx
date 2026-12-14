"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Card,
  Title,
  Text,
  Grid,
  Metric,
  Flex,
  Badge,
  Dialog,
  DialogPanel,
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
  Button,
  AreaChart,
} from "@tremor/react";
import {
  FileEdit,
  Users,
  Ticket,
  TrendingUp,
  X,
  DollarSign,
  User,
  MessageSquare,
  ArrowLeft,
  PlusSquare,
  MinusSquare,
  LayoutGrid,
  BookOpen,
  Search,
  Smartphone,
  ClipboardList,
  FileText,
  Calendar,
} from "lucide-react";
import dynamic from "next/dynamic";
import NewInvoiceDialog from "./bingo/NewInvoiceDialog";
import WhatsAppPopup from "./bingo/WhatsAppPopup";
import UnsoldCardsReportDialog from "./UnsoldCardsReportDialog";
import MobileCardTable from "./MobileCardTable";
import { singleRelation } from "@/lib/utils";
import {
  dashApi,
  fetchInvoiceByNumber,
  type DashApiResponse,
} from "./dashboard/dashboard-api";
import { formatCurrency, formatEventDate } from "./dashboard/format";
import { useDashboardRealtime } from "./dashboard/useDashboardRealtime";
import DashboardHeader from "./dashboard/DashboardHeader";
import TopCustomersCard from "./dashboard/TopCustomersCard";
import LevelAssignmentCard from "./dashboard/LevelAssignmentCard";
import CardTypeSummaryCard from "./dashboard/CardTypeSummaryCard";
import CardPriceSummaryCard from "./dashboard/CardPriceSummaryCard";
import ActivityPanel from "./dashboard/ActivityPanel";
import DateSalesModal from "./dashboard/DateSalesModal";
import EventDateSummaryModal from "./dashboard/EventDateSummaryModal";
import ManagerBreakdownModal from "./dashboard/ManagerBreakdownModal";
import CustomerInvoicesModal from "./dashboard/CustomerInvoicesModal";
import QuickCardDetailModal from "./dashboard/QuickCardDetailModal";
import StudentCardsModal from "./dashboard/StudentCardsModal";
import RealizedSalesModal from "./dashboard/RealizedSalesModal";
import CustomerListModal from "./dashboard/CustomerListModal";
import RegisteredCardsModal from "./dashboard/RegisteredCardsModal";
import type {
  CardPriceSummary,
  CardTypeSummary,
  Customer,
  CustomerInvoice,
  DashboardData,
  DateInvoice,
  GroupInvoice,
  InvoiceCard,
  LevelAssignment,
  LevelStudent,
  ManagerBreakdown,
  RecentContact,
  RecentInvoice,
  RegisteredCard,
  SalesSummaryGroup,
  StudentCard,
  DailySale,
  TopCustomer,
} from "@/app/admin/dashboard-core";
import type {
  CountryCode,
  InvoiceWithCards,
  SearchCardDetail,
  SearchResult,
} from "@/types/bingo";

interface RealtimeDashboardWrapperProps {
  initialData: DashboardData;
}

/**
 * Client component that wraps the dashboard content and listens for real-time updates.
 */
export default function RealtimeDashboardWrapper({
  initialData,
}: RealtimeDashboardWrapperProps) {
  const [data, setData] = useState<DashboardData>(initialData);
  /** Fecha abierta en el modal "Ventas del Día" (null = cerrado). */
  const [dateModalDate, setDateModalDate] = useState<string | null>(null);
  /** Modal "Ventas del <fecha del evento>" abierto desde el gráfico de avance. */
  const [isEventDateSummaryOpen, setIsEventDateSummaryOpen] = useState(false);
  const [isManagerDetailOpen, setIsManagerDetailOpen] = useState(false);
  const [isLoadingDrillDown, setIsLoadingDrillDown] = useState(false);
  /** Cliente abierto en el modal de facturas (null = cerrado). */
  const [customerModalName, setCustomerModalName] = useState<string | null>(null);
  const [cardTypeSummary, setCardTypeSummary] = useState<CardTypeSummary[]>([]);
  /** Resumen por precio de venta (sales_price) de cartones Vendido/Donado. */
  const [cardPriceSummary, setCardPriceSummary] = useState<CardPriceSummary[]>([]);
  const [assignmentByLevel, setAssignmentByLevel] = useState<LevelAssignment[]>([]);
  /** Alumno abierto en el modal de cartones (null = cerrado). */
  const [studentModal, setStudentModal] = useState<LevelStudent | null>(null);
  const [isUnsoldReportOpen, setIsUnsoldReportOpen] = useState(false);


  /** Cartón abierto en el detalle rápido (null = cerrado). */
  const [quickCard, setQuickCard] = useState<SearchCardDetail | null>(null);

  const [countries, setCountries] = useState<CountryCode[]>([]);
  const [isConsultInvoiceOpen, setIsConsultInvoiceOpen] = useState(false);
  const [consultingInvoice, setConsultingInvoice] = useState<InvoiceWithCards | null>(null);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [whatsAppInvoice, setWhatsAppInvoice] = useState<InvoiceWithCards | null>(null);

  const [isCustomerListOpen, setIsCustomerListOpen] = useState(false);

  const [isRealizedOpen, setIsRealizedOpen] = useState(false);

  const [isRegisteredOpen, setIsRegisteredOpen] = useState(false);

  const loadCardTypeSummary = async () => {
    const res = await dashApi<DashApiResponse<CardTypeSummary[]>>("card-type-summary");
    if (res.success && res.data) setCardTypeSummary(res.data);
  };

  const loadCardPriceSummary = async () => {
    const res = await dashApi<DashApiResponse<CardPriceSummary[]>>("card-price-summary");
    if (res.success && res.data) setCardPriceSummary(res.data);
  };

  const loadAssignmentByLevel = async () => {
    const res = await dashApi<DashApiResponse<LevelAssignment[]>>("assignment-by-level");
    if (res.success && res.data) setAssignmentByLevel(res.data);
  };

  const loadCountries = async () => {
    const res = await dashApi<DashApiResponse<CountryCode[]>>("countries");
    if (res.success && res.data) setCountries(res.data);
  };

  /** Recarga los tres resúmenes (también tras cada refresco realtime). */
  const loadSummaries = () => {
    loadCardTypeSummary();
    loadCardPriceSummary();
    loadAssignmentByLevel();
  };

  useEffect(() => {
    loadSummaries();
    loadCountries();
  }, []);

  const { reportedDelta } = useDashboardRealtime({
    companyId: data.companyId,
    setData,
    onRefreshed: loadSummaries,
  });

  const handleDateDrillDown = (date: string) => setDateModalDate(date);

  /**
   * Abre la consulta de factura (apilada) tras cargarla vía /api/invoice.
   * Devuelve `true` si se abrió; si falla avisa con `alert`.
   */
  const consultInvoice = async (
    invoiceNumber: string | number,
  ): Promise<boolean> => {
    const res = await fetchInvoiceByNumber(invoiceNumber);
    if (res.success && res.data) {
      setConsultingInvoice(res.data);
      setIsConsultInvoiceOpen(true);
      return true;
    }
    alert(
      "Error al cargar detalles de factura: " + (res.error || "Sin datos"),
    );
    return false;
  };

  /**
   * Drill-down al clicar la fecha del evento en "Avance de Ventas":
   * abre el resumen de ventas de esa fecha (la ventana carga sus datos).
   */
  const handleEventDateDrillDown = () => {
    if (!data.eventDate) return;
    setIsEventDateSummaryOpen(true);
  };

  const handleManagerDrillDown = () => setIsManagerDetailOpen(true);

  /** Abre las facturas pagadas de un cliente del ranking (drill-down). */
  const handleCustomerInvoices = (customerName: string) =>
    setCustomerModalName(customerName);

  const handleStudentDrillDown = (student: LevelStudent) =>
    setStudentModal(student);

  const handleCustomerDrillDown = () => {
    if (!data.companyId) return;
    setIsCustomerListOpen(true);
  };

  const handleRealizedDrillDown = () => {
    setIsRealizedOpen(true);
  };

  /** Drill-down: cartones auto-registrados en /registro (Participantes). */
  const handleRegisteredDrillDown = () => setIsRegisteredOpen(true);

  /** Acción al elegir un resultado del buscador universal. */
  const handleSearchResultClick = async (result: SearchResult) => {
    if (result.type === "invoice") {
      await consultInvoice(result.id);
    } else if (result.type === "card") {
      // Si el cartón no se pudo enriquecer, `raw` es la fila de la RPC:
      // se muestra el detalle con solo el número de cartón.
      setQuickCard(
        "card_number" in result.raw
          ? result.raw
          : {
              card_number: Number(result.id),
              player_name: null,
              card_status: null,
              card_type: null,
              invoice_number: null,
            },
      );
    }
  };

  return (
    <div className="space-y-8">
      {/* Panel 1: Header y Gráficos */}
      <section className="space-y-6">
        <DashboardHeader
          data={data}
          onSelectResult={handleSearchResultClick}
          onEventDateDrillDown={handleEventDateDrillDown}
          onManagerDrillDown={handleManagerDrillDown}
          onDateDrillDown={handleDateDrillDown}
        />

        {data.hasEvent && (data.topCustomers || []).length > 0 && (
          <TopCustomersCard
            topCustomers={data.topCustomers ?? []}
            onCustomerClick={handleCustomerInvoices}
          />
        )}

        {data.hasEvent && assignmentByLevel.length > 0 && (
          <LevelAssignmentCard
            assignmentByLevel={assignmentByLevel}
            onStudentClick={handleStudentDrillDown}
            onOpenUnsoldReport={() => setIsUnsoldReportOpen(true)}
          />
        )}

        {data.hasEvent && (
          <CardTypeSummaryCard cardTypeSummary={cardTypeSummary} />
        )}

        {data.hasEvent && cardPriceSummary.length > 0 && (
          <CardPriceSummaryCard cardPriceSummary={cardPriceSummary} />
        )}
      </section>

      {/* Modal: Detalle de Ventas por Fecha */}
      {dateModalDate !== null && (
        <DateSalesModal
          date={dateModalDate}
          onClose={() => setDateModalDate(null)}
          onConsultInvoice={consultInvoice}
        />
      )}

      {/* Modal: Resumen de ventas de la fecha del evento */}
      {isEventDateSummaryOpen && data.eventDate && (
        <EventDateSummaryModal
          eventDate={data.eventDate}
          onClose={() => setIsEventDateSummaryOpen(false)}
          onConsultInvoice={consultInvoice}
        />
      )}

      {/* Modal: Desglose por Vendedor */}
      {isManagerDetailOpen && (
        <ManagerBreakdownModal
          realized={data.realized}
          onClose={() => setIsManagerDetailOpen(false)}
        />
      )}

      {/* Modal: Facturas de un Cliente (drill-down del top de clientes) */}
      {customerModalName !== null && (
        <CustomerInvoicesModal
          customerName={customerModalName}
          onClose={() => setCustomerModalName(null)}
        />
      )}

      {/* Modal: Detalle Rápido de Cartón (desde búsqueda) */}
      {quickCard && (
        <QuickCardDetailModal
          card={quickCard}
          onClose={() => setQuickCard(null)}
          onConsultInvoice={consultInvoice}
        />
      )}

      {/* Modal: Detalle de Cartones por Alumno */}
      {studentModal && (
        <StudentCardsModal
          student={studentModal}
          onClose={() => setStudentModal(null)}
        />
      )}

      {/* Modal: Detalle de Ventas Realizadas (Drill down) */}
      {isRealizedOpen && (
        <RealizedSalesModal
          dailySales={data.dailySales}
          realized={data.realized}
          onClose={() => setIsRealizedOpen(false)}
        />
      )}

      {/* Panel 2: Resumen de actividad y estadísticas generales */}
      <ActivityPanel
        data={data}
        reportedDelta={reportedDelta}
        onCustomerListClick={handleCustomerDrillDown}
        onRegisteredClick={handleRegisteredDrillDown}
        onRealizedClick={handleRealizedDrillDown}
        onConsultInvoice={consultInvoice}
      />

      {/* Consultación de Factura (desde búsqueda) */}
      <NewInvoiceDialog
        isOpen={isConsultInvoiceOpen}
        onClose={() => {
          setIsConsultInvoiceOpen(false);
          setConsultingInvoice(null);
        }}
        invoice={consultingInvoice}
        currentEvent={{
          companyId: data.companyId ?? "",
          eventId: data.eventId ?? "",
          cardValue: data.cardValue,
        }}
        countries={countries}
        readOnly={true}
        stacked={true}
        onSuccess={() => {}}
        onWhatsApp={(inv) => {
          setWhatsAppInvoice(inv);
          setIsWhatsAppOpen(true);
        }}
      />

      <WhatsAppPopup
        isOpen={isWhatsAppOpen}
        onClose={() => setIsWhatsAppOpen(false)}
        invoice={whatsAppInvoice}
      />

      {/* Modal: Listado de Clientes Registrados */}
      {isCustomerListOpen && (
        <CustomerListModal onClose={() => setIsCustomerListOpen(false)} />
      )}

      {/* Modal: Cartones Reportados (/registro — modo Participantes) */}
      {isRegisteredOpen && (
        <RegisteredCardsModal
          reportedDelta={reportedDelta}
          onClose={() => setIsRegisteredOpen(false)}
        />
      )}

      {/* Informe de cartones asignados no vendidos del evento del dashboard */}
      {data.hasEvent && (
        <UnsoldCardsReportDialog
          isOpen={isUnsoldReportOpen}
          onClose={() => setIsUnsoldReportOpen(false)}
          events={[
            {
              company_id: Number(data.companyId),
              event_id: data.eventId ?? "",
              event_name: data.eventName || "",
            },
          ]}
        />
      )}
    </div>
  );
}
