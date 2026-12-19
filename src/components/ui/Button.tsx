import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import styles from "./Button.module.css";

type Variant = "solid" | "ghost" | "quiet";
type Common = { variant?: Variant; size?: "md" | "sm"; children: ReactNode; className?: string };
type AsButton = Common & Omit<ComponentProps<"button">, "className" | "children"> & { href?: undefined };
type AsLink = Common & Omit<ComponentProps<typeof Link>, "className" | "children">;

export function Button(props: AsButton | AsLink) {
  const { variant = "solid", size = "md", className, children, ...rest } = props;
  const cls = [styles.btn, styles[variant], styles[size], className].filter(Boolean).join(" ");
  if ("href" in rest && rest.href !== undefined) return <Link className={cls} {...(rest as Omit<AsLink, keyof Common>)}>{children}</Link>;
  return <button className={cls} {...(rest as Omit<AsButton, keyof Common>)}>{children}</button>;
}
