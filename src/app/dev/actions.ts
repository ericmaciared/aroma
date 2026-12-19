"use server";

import { updateTag, refresh } from "next/cache";
import { cookies } from "next/headers";
import { DEV_COOKIE, requireDev } from "@/lib/dev";
import { insertReport, PROBLEMS, updateReport, type Problem, type ReportStatus, type Subject } from "@/lib/reports";

/** Shows or hides the dev bar and the perfume panels, for this browser. */
export async function toggleOverlay() {
  await requireDev();
  const jar = await cookies();
  if (jar.get(DEV_COOKIE)?.value === "1") jar.delete(DEV_COOKIE);
  else jar.set(DEV_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/" });
}

/** Drops the cached catalogue, so the pages read the database again (after a load, say). */
export async function refreshCatalogue() {
  await requireDev();
  updateTag("catalog");
}

export type ReportState = { ok: boolean; message: string } | null;

/** Flags a bottle or note image as broken, wrong or poor. */
export async function reportImage(_prev: ReportState, form: FormData): Promise<ReportState> {
  const access = await requireDev();
  const subject = form.get("subject"), slug = String(form.get("slug") ?? "").trim(), problem = form.get("problem");
  if ((subject !== "bottle" && subject !== "note") || !slug || typeof problem !== "string" || !(problem in PROBLEMS)) {
    return { ok: false, message: "That report is missing something." };
  }
  const imageUrl = String(form.get("image_url") ?? "") || null;
  try {
    await insertReport({
      subject: subject as Subject, slug, problem: problem as Problem,
      comment: String(form.get("comment") ?? "").trim().slice(0, 500) || null,
      image_url: imageUrl, reported_by: access.email ?? access.via ?? null,
    });
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  refresh();
  return { ok: true, message: "Reported." };
}

/** Marks a report fixed or dismissed, or opens it again. */
export async function setReportStatus(form: FormData) {
  await requireDev();
  const id = Number(form.get("id")), status = form.get("status");
  if (!Number.isInteger(id) || !["open", "fixed", "dismissed"].includes(String(status))) return;
  await updateReport(id, status as ReportStatus);
  refresh();
}
