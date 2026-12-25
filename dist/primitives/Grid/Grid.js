import { jsx as _jsx } from "react/jsx-runtime";
import { customizePart } from '../customization.js';
export function Grid({ className, slotProps, columns = 12, gap = 'md', children }) {
    columns = Number.isInteger(columns) && columns >= 1 && columns <= 12 ? columns : 12;
    return (_jsx("div", { "data-columns": columns, "data-gap": gap, style: { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }, className: "cieo cieo-grid", ...customizePart(slotProps?.root, "cieo cieo-grid", { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }, className), children: children }));
}
