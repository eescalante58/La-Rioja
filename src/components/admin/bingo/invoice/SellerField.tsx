import type { InputHTMLAttributes, ReactNode } from "react";
import { Text } from "@tremor/react";
import { PLUS_LABEL_CLASS } from "./fieldStyles";

interface SellerFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Etiqueta; por defecto la de Factura Plus. */
  label?: string;
  labelClassName?: string;
  /** Clase de la celda; por defecto la de Factura Plus. */
  className?: string;
  /** Clases extra del input (p. ej. `disabled:opacity-50`). */
  inputExtraClassName?: string;
  /** Atributos extra del input (foco, `list`, `disabled`…). */
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  /** Contenido tras el input (lista de sugerencias o `<datalist>`). */
  children?: ReactNode;
}

/** Celda "Vendido por" (`manager_name`, obligatorio). */
export default function SellerField({
  value,
  onChange,
  label = "Vendido por",
  labelClassName = PLUS_LABEL_CLASS,
  className = "space-y-1 col-span-2 relative",
  inputExtraClassName,
  inputProps,
  children,
}: SellerFieldProps) {
  return (
    <div className={className}>
      <Text className={labelClassName}>{label}</Text>
      <input
        name="manager_name"
        placeholder="Nombre del vendedor..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        {...inputProps}
        autoComplete="off"
        className={`w-full text-sm border border-gray-300 dark:border-gray-800 rounded-lg bg-white dark:bg-gray-900 focus:ring-2 focus:ring-larioja-azul/20 focus:border-larioja-azul transition-all duration-200 p-2 text-gray-900 dark:text-gray-100${
          inputExtraClassName ? ` ${inputExtraClassName}` : ""
        }`}
      />
      {children}
    </div>
  );
}
