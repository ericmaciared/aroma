"use client";
import { useActionState, useState } from "react";
import { reportImage, type ReportState } from "@/app/dev/actions";
import styles from "./Dev.module.css";

const PROBLEMS = [["broken", "Broken"], ["wrong", "Wrong image"], ["poor", "Poor quality"], ["other", "Other"]] as const;

/** A small "Report" button that opens a form to flag a bottle or note image. */
export function ReportForm({ subject, slug, imageUrl, broken = false }: { subject: "bottle" | "note"; slug: string; imageUrl: string | null; broken?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ReportState, FormData>(reportImage, null);
  if (state?.ok) return <span className={styles.done}>Reported</span>;
  if (!open) return <button type="button" className={styles.linkButton} onClick={() => setOpen(true)}>Report</button>;
  return (
    <form action={action} className={styles.report}>
      <input type="hidden" name="subject" value={subject} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="image_url" value={imageUrl ?? ""} />
      <select name="problem" defaultValue={broken ? "broken" : "wrong"} aria-label="Problem">
        {PROBLEMS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </select>
      <input name="comment" placeholder="What's wrong? (optional)" maxLength={500} aria-label="Comment" />
      <div className={styles.reportActions}>
        <button className={styles.linkButton} disabled={pending}>{pending ? "Sending…" : "Send"}</button>
        <button type="button" className={styles.linkButton} onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {state && !state.ok && <p className={styles.error}>{state.message}</p>}
    </form>
  );
}
