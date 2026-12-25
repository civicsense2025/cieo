// src/primitives/Heading/Heading.tsx
/* Heading. Section titles h1–h6 with an em-based scale. One h1 per page. */
import type { ReactNode } from 'react';
import type { PrimitivePartProps } from '../parts.js';
import { customizePart } from '../customization.js';
export interface HeadingProps {
  className?: string;
  slotProps?: { root?: PrimitivePartProps };

  /** Heading level. Defaults to 2. */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  /** The title text. */
  children: ReactNode;
}

export function Heading({ className, slotProps, level = 2, children }: HeadingProps) {
  const safeLevel = Number.isInteger(level) && level >= 1 && level <= 6 ? level : 2;
  const Tag = `h${safeLevel}` as const;
  return (
    <Tag data-level={safeLevel} className="cieo cieo-p-heading" {...customizePart(slotProps?.root, "cieo cieo-p-heading", undefined, className)}>
      {children}
    </Tag>
  );
}
