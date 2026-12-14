import { Text, TextInput } from "@tremor/react";
import { DollarSign } from "lucide-react";
import { formatCurrency } from "@/components/admin/dashboard/format";
import { PLUS_LABEL_CLASS } from "./fieldStyles";

interface InvoiceTotalsProps {
  cardsNumber: number;
  cardPrice: number;
  /** Con estado "Donada" el valor unitario queda de solo lectura. */
  status: string;
  onCardsNumberChange: (n: number) => void;
  onCardPriceChange: (price: number) => void;
  /** Deshabilita los campos (modo consulta). */
  disabled?: boolean;
  labelClassName?: string;
}

/**
 * Tres celdas consecutivas: "N° Cartones", "Valor Unitario" y "Total"
 * (con el campo oculto `total_amount`). Se colocan dentro de la cuadrícula
 * de cada diálogo.
 */
export default function InvoiceTotals({
  cardsNumber,
  cardPrice,
  status,
  onCardsNumberChange,
  onCardPriceChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
}: InvoiceTotalsProps) {
  return (
    <>
      <div className="space-y-1">
        <Text className={labelClassName}>N° Cartones</Text>
        <TextInput
          name="cards_number"
          type="number"
          value={cardsNumber.toString()}
          onValueChange={(v) => onCardsNumberChange(parseInt(v) || 0)}
          required
          disabled={disabled}
        />
      </div>
      <div className="space-y-1">
        <Text className={labelClassName}>Valor Unitario</Text>
        <TextInput
          name="card_price"
          type="number"
          step="0.01"
          icon={DollarSign}
          value={cardPrice.toString()}
          onValueChange={(v) => onCardPriceChange(parseFloat(v) || 0)}
          required
          disabled={disabled}
          readOnly={status === "Donada"}
        />
      </div>
      <div className="space-y-1">
        <Text className={labelClassName}>Total</Text>
        <TextInput
          value={formatCurrency(cardsNumber * cardPrice)}
          disabled
          icon={DollarSign}
        />
        <input
          type="hidden"
          name="total_amount"
          value={cardsNumber * cardPrice}
        />
      </div>
    </>
  );
}
