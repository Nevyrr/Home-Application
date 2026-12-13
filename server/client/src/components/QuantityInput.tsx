import React from "react";
import { SHOPPING_UNITS } from "../constants/index.ts";

interface QuantityInputProps {
  count: number;
  unit: string;
  onChange: (data: { count: number; unit: string }) => void;
  disabled?: boolean;
}

const QuantityInput = ({ count, unit, onChange, disabled = false }: QuantityInputProps) => {
    const normalizedUnit = unit === "u" ? "" : unit;

    const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const nextCount = Number(e.target.value);
        const safeCount = Number.isFinite(nextCount) ? Math.min(999, Math.max(0, nextCount)) : 0;
        onChange({ count: safeCount, unit: normalizedUnit });
    };

    const handleUnitChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        onChange({ count: count, unit: e.target.value });
    };

    return (
        <div className="quantity-input-row">
            <input
                aria-label="Quantité"
                type="number"
                value={count}
                disabled={disabled}
                onChange={handleQuantityChange}
                className="input quantity-input-count"
                placeholder="Qt"
                min="0"
                max="999"
                step="any"
                inputMode="decimal"
                title="Entrez un nombre entre 0 et 999"
            />
            <select
                aria-label="Unité"
                value={normalizedUnit}
                disabled={disabled}
                onChange={handleUnitChange}
                className="input quantity-input-unit"
            >
                {!SHOPPING_UNITS.some(unit => unit === normalizedUnit) && <option>{normalizedUnit}</option>}
                {SHOPPING_UNITS.map((unitOption) => (
                    <option key={unitOption} value={unitOption}>
                        {unitOption || "Unité"}
                    </option>
                ))}
            </select>
        </div>
    );
};

export default QuantityInput;

