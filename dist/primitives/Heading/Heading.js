import { jsx as _jsx } from "react/jsx-runtime";
import { customizePart } from '../customization.js';
export function Heading({ className, slotProps, level = 2, children }) {
    const safeLevel = Number.isInteger(level) && level >= 1 && level <= 6 ? level : 2;
    const Tag = `h${safeLevel}`;
    return (_jsx(Tag, { "data-level": safeLevel, className: "cieo cieo-p-heading", ...customizePart(slotProps?.root, "cieo cieo-p-heading", undefined, className), children: children }));
}
