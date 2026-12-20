import type { CSSProperties, ReactNode } from "react";
import { scentField, type FieldInput } from "@/design/field";
import styles from "./ScentField.module.css";

type Props = FieldInput & { drift?: boolean; className?: string; style?: CSSProperties; children?: ReactNode };

/** A perfume's colour field. With `drift`, the field breathes slowly (transform only, off for reduced motion). */
export function ScentField({ drift, className, style, children, ...input }: Props) {
  const bg = scentField(input);
  return (
    <div className={[styles.field, className].filter(Boolean).join(" ")} style={style}>
      <div className={`${styles.layer} ${drift ? "drift" : ""}`} style={{ background: bg }} data-field-layer aria-hidden />
      {children}
    </div>
  );
}
