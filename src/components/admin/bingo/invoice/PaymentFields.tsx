import type { ReactNode } from "react";
import { Text, Select, SelectItem } from "@tremor/react";
import { PLUS_LABEL_CLASS } from "./fieldStyles";

/** Props comunes de las celdas de pago. */
interface CellProps {
  /** Deshabilita el campo (modo consulta). */
  disabled?: boolean;
  labelClassName?: string;
}

/**
 * Celda "Fecha" (`invoice_date`, obligatoria). `before` se pinta dentro de
 * la celda, sobre la etiqueta (p. ej. la fecha de registro).
 */
export function InvoiceDateField({
  value,
  onChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
  inputExtraClassName,
  before,
}: CellProps & {
  value: string;
  onChange: (value: string) => void;
  /** Clases extra del input (p. ej. `disabled:opacity-50`). */
  inputExtraClassName?: string;
  before?: ReactNode;
}) {
  return (
    <div className="space-y-1">
      {before}
      <Text className={labelClassName}>Fecha</Text>
      <input
        name="invoice_date"
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        disabled={disabled}
        className={`w-full p-2 text-sm rounded-lg border border-gray-200 dark:border-gray-800 bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-larioja-azul${
          inputExtraClassName ? ` ${inputExtraClassName}` : ""
        }`}
      />
    </div>
  );
}

/** Celda "Método de Pago" (`payment_method`). */
export function PaymentMethodField({
  value,
  onChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
}: CellProps & { value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-1">
      <Text className={labelClassName}>Método de Pago</Text>
      <Select
        value={value}
        onValueChange={onChange}
        enableClear={false}
        disabled={disabled}
      >
        <SelectItem value="efectivo">Efectivo</SelectItem>
        <SelectItem value="transferencia">Transferencia</SelectItem>
        <SelectItem value="tarjeta debito">Tarjeta Débito</SelectItem>
        <SelectItem value="tarjeta credito">Tarjeta Crédito</SelectItem>
      </Select>
      <input type="hidden" name="payment_method" value={value} />
    </div>
  );
}

/**
 * Celda "Estado" (`status`). `onChange` recibe el valor elegido; quien lo
 * usa decide qué más cambia (p. ej. precio en $0 si es "Donada").
 */
export function InvoiceStatusField({
  value,
  onChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
}: CellProps & { value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-1">
      <Text className={labelClassName}>Estado</Text>
      <Select
        value={value}
        onValueChange={onChange}
        enableClear={false}
        disabled={disabled}
      >
        <SelectItem value="pagada">Pagada</SelectItem>
        <SelectItem value="pendiente">Pendiente</SelectItem>
        <SelectItem value="Donada">Donada</SelectItem>
      </Select>
      <input type="hidden" name="status" value={value} />
    </div>
  );
}

/** Bloque "Observación" (`observation`). */
export function ObservationField({
  value,
  onChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
  rows,
  textareaClassName = "w-full p-2 text-sm rounded-lg border border-gray-200 dark:border-gray-800 bg-transparent dark:text-white focus:outline-none focus:ring-2 focus:ring-larioja-azul resize-none",
}: CellProps & {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  /** Clase completa del textarea; por defecto la de Factura Plus. */
  textareaClassName?: string;
}) {
  return (
    <div className="space-y-1">
      <Text className={labelClassName}>Observación</Text>
      <textarea
        name="observation"
        placeholder="Detalles adicionales de la factura..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={rows}
        className={textareaClassName}
      />
    </div>
  );
}
