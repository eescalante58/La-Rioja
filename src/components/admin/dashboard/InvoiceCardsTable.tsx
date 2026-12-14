import {
  Table,
  TableHead,
  TableRow,
  TableHeaderCell,
  TableBody,
  TableCell,
} from "@tremor/react";
import MobileCardTable from "../MobileCardTable";
import { singleRelation } from "@/lib/utils";
import type { InvoiceCard } from "@/app/admin/dashboard-core";

interface InvoiceCardsTableProps {
  /** Cartones de la factura seleccionada. */
  cards: InvoiceCard[];
}

/**
 * Tabla de cartones de una factura (tipo, estado, jugador, alumno y nivel).
 * Compartida por los modales de vendedor y de cliente.
 */
export default function InvoiceCardsTable({ cards }: InvoiceCardsTableProps) {
  return (
    <div className="flex-1 overflow-auto custom-scrollbar">
      <MobileCardTable className="sm:min-w-[800px] md:min-w-full">
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>N° Cartón</TableHeaderCell>
              <TableHeaderCell>Tipo</TableHeaderCell>
              <TableHeaderCell>Estado</TableHeaderCell>
              <TableHeaderCell>Jugador</TableHeaderCell>
              <TableHeaderCell>Teléfono</TableHeaderCell>
              <TableHeaderCell>Alumno</TableHeaderCell>
              <TableHeaderCell>Nivel</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {cards.map((card, idx) => {
              const sc = Array.isArray(card.students_cards)
                ? card.students_cards[0]
                : card.students_cards;
              const student = singleRelation(sc?.students);
              return (
                <TableRow key={idx}>
                  <TableCell className="font-bold">
                    {card.card_number}
                  </TableCell>
                  <TableCell>{card.card_type || "—"}</TableCell>
                  <TableCell>{card.card_status || "—"}</TableCell>
                  <TableCell className="max-w-[150px] truncate">
                    {card.player_name || "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {card.player_phone_number || "—"}
                  </TableCell>
                  <TableCell className="max-w-[150px] truncate">
                    {student?.student_name || "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {student?.student_level || "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </MobileCardTable>
    </div>
  );
}
