import Link from "next/link";
import Image from "next/image";
import { ViewTransition } from "react";
import type { FieldInput } from "@/design/field";
import { ScentField } from "./ScentField";
import styles from "./BottleCard.module.css";

type Props = FieldInput & { href: string; name: string; house: string; image: string | null; priority?: boolean };

/** A perfume in a grid: its bottle standing on its colour field. Morphs into the perfume page via a shared view transition. */
export function BottleCard({ href, name, house, image, priority, ...field }: Props) {
  return (
    <Link href={href} className={`${styles.card} lift`}>
      <ViewTransition name={`field-${field.seed}`} share="morph" default="none">
        <ScentField {...field} className={styles.field}>
          {image && <Image className={styles.bottle} src={image} alt="" width={720} height={900} sizes="(max-width: 700px) 50vw, 25vw" priority={priority} />}
        </ScentField>
      </ViewTransition>
      <span className={styles.meta}>
        <span className={`${styles.house} label`}>{house}</span>
        <span className={styles.name}>{name}</span>
      </span>
    </Link>
  );
}
