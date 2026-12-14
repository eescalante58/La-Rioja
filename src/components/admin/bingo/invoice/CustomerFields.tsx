import type { ReactNode } from "react";
import { Text, TextInput, type TextInputProps } from "@tremor/react";
import { Smartphone } from "lucide-react";
import { PLUS_LABEL_CLASS } from "./fieldStyles";

/** Props comunes de las celdas de cliente. */
interface CellProps {
  value: string;
  onChange: (value: string) => void;
  /** Deshabilita el campo (modo consulta). */
  disabled?: boolean;
  labelClassName?: string;
  /** Clase de la celda; por defecto la de Factura Plus. */
  className?: string;
  /** Props extra del input (foco, autocompletado, tipo…). */
  inputProps?: Partial<TextInputProps>;
  /** Contenido tras el input (p. ej. lista de sugerencias). */
  children?: ReactNode;
}

/** Celda "Nombre del Cliente" (`customer_name`, obligatorio). */
export function CustomerNameField({
  value,
  onChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
  className = "space-y-1 relative",
  inputProps,
  children,
}: CellProps) {
  return (
    <div className={className}>
      <Text className={labelClassName}>Nombre del Cliente</Text>
      <TextInput
        name="customer_name"
        placeholder="Juan Pérez"
        value={value}
        onValueChange={onChange}
        {...inputProps}
        required
        disabled={disabled}
      />
      {children}
    </div>
  );
}

/** Celda "Teléfono" (`phone_number`). */
export function CustomerPhoneField({
  value,
  onChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
  className = "space-y-1 relative",
  inputProps,
  children,
}: CellProps) {
  return (
    <div className={className}>
      <Text className={labelClassName}>Teléfono</Text>
      <TextInput
        name="phone_number"
        placeholder="1234567"
        value={value}
        onValueChange={onChange}
        {...inputProps}
        disabled={disabled}
      />
      {children}
    </div>
  );
}

/**
 * Celda "WhatsApp" (`whatsapp_number`). Si recibe `action`, lo muestra al
 * lado del input (p. ej. el botón de enviar WhatsApp).
 */
export function WhatsAppField({
  value,
  onChange,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
  className = "space-y-1",
  inputProps,
  action,
}: Omit<CellProps, "children"> & { action?: ReactNode }) {
  const input = (
    <TextInput
      name="whatsapp_number"
      value={value}
      onValueChange={onChange}
      icon={Smartphone}
      {...inputProps}
      disabled={disabled}
    />
  );
  return (
    <div className={className}>
      <Text className={labelClassName}>WhatsApp</Text>
      {action ? (
        <div className="flex gap-2">
          {input}
          {action}
        </div>
      ) : (
        input
      )}
    </div>
  );
}
