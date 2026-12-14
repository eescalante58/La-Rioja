import { Text } from "@tremor/react";
import { PLUS_LABEL_CLASS } from "./fieldStyles";
import { flagUrl, type PhoneAreaState } from "./usePhoneArea";

interface PhoneAreaFieldProps {
  /** Estado devuelto por `usePhoneArea`. */
  area: PhoneAreaState;
  /** Deshabilita el campo y oculta la lista de países (modo consulta). */
  disabled?: boolean;
  labelClassName?: string;
  /** Clases extra del input (p. ej. `disabled:opacity-50`). */
  inputExtraClassName?: string;
}

/**
 * Celda "Código de Área": input con bandera del país detectado, lista
 * desplegable de países y el campo oculto `phone_area` del formulario.
 */
export default function PhoneAreaField({
  area,
  disabled,
  labelClassName = PLUS_LABEL_CLASS,
  inputExtraClassName,
}: PhoneAreaFieldProps) {
  const { selectedCountry, filteredCountries, phoneArea } = area;
  return (
    <div className="space-y-1 relative">
      <Text className={labelClassName}>Código de Área</Text>
      <div className="relative">
        {selectedCountry && (
          <img
            src={flagUrl(selectedCountry.iso2)}
            alt={selectedCountry.name}
            className="absolute left-2.5 top-1/2 h-4 w-6 -translate-y-1/2 rounded-[2px] object-cover"
          />
        )}
        <input
          type="text"
          inputMode="tel"
          autoComplete="off"
          value={phoneArea}
          placeholder="+503"
          title={selectedCountry?.name}
          disabled={disabled}
          onChange={(e) => area.typeArea(e.target.value)}
          onFocus={() => {
            if (disabled) return;
            area.focusArea();
          }}
          onBlur={area.blurArea}
          className={`w-full rounded-lg border border-gray-300 bg-white py-2 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 ${
            inputExtraClassName ? `${inputExtraClassName} ` : ""
          }${selectedCountry ? "pl-10 pr-2" : "px-3"}`}
        />
      </div>
      {!disabled && area.areaListOpen && filteredCountries.length > 0 && (
        <ul className="absolute left-0 z-50 mt-1 max-h-48 w-72 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900 custom-scrollbar">
          {filteredCountries.map((country) => (
            <li key={`${country.name}-${country.phone_code}`}>
              <button
                type="button"
                onMouseDown={() => area.pickCountry(country)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                <img
                  src={flagUrl(country.iso2, 20)}
                  alt=""
                  className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover"
                />
                <span className="shrink-0 font-bold text-gray-800 dark:text-gray-100">
                  {country.phone_code}
                </span>
                <span className="truncate text-gray-500 dark:text-gray-400">
                  - {country.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <input type="hidden" name="phone_area" value={phoneArea} />
    </div>
  );
}
