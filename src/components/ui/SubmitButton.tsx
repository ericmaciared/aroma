"use client";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** What the button says while its form is being sent, such as "Signing in…". */
  pending: string;
  className?: string;
  /** For a form with several actions: this button's own action. Only the button that was pressed shows its pending label. */
  formAction?: (data: FormData) => void | Promise<void>;
};

/**
 * A form's submit button that shows it's working: its label changes and every button in the form
 * is disabled until the server answers, so a slow click doesn't look broken or get sent twice.
 */
export function SubmitButton({ children, pending: pendingLabel, className = "button", formAction }: Props) {
  const status = useFormStatus();
  const mine = status.pending && (!formAction || status.action === formAction);
  return (
    <button className={className} formAction={formAction} disabled={status.pending} aria-disabled={status.pending} data-pending={mine || undefined}>
      {mine ? pendingLabel : children}
    </button>
  );
}
