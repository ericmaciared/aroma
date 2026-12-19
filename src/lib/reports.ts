import "server-only";
import { adminClient } from "./admin";

export const PROBLEMS = { broken: "Broken", wrong: "Wrong image", poor: "Poor quality", other: "Other" } as const;
export type Problem = keyof typeof PROBLEMS;
export type Subject = "bottle" | "note";
export type ReportStatus = "open" | "fixed" | "dismissed";

export type Report = {
  id: number; subject: Subject; slug: string; problem: Problem; comment: string | null; image_url: string | null;
  reported_by: string | null; status: ReportStatus; created_at: string; resolved_at: string | null;
};

/** Reports, newest first. `error` explains why there are none to show when reports can't be read. */
export async function listReports(status?: ReportStatus): Promise<{ reports: Report[]; error: string | null }> {
  const db = adminClient();
  if (!db) return { reports: [], error: "Add SUPABASE_SERVICE_ROLE_KEY to the environment to keep image reports." };
  let q = db.from("image_reports").select("*").order("created_at", { ascending: false }).limit(500);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) return { reports: [], error: `Couldn't read reports: ${error.message}. Has the dev dashboard migration run?` };
  return { reports: data as Report[], error: null };
}

/** Open reports per "subject:slug", for badges on image grids. */
export async function openReportCounts(): Promise<Map<string, number>> {
  const { reports } = await listReports("open");
  const counts = new Map<string, number>();
  for (const r of reports) counts.set(`${r.subject}:${r.slug}`, (counts.get(`${r.subject}:${r.slug}`) ?? 0) + 1);
  return counts;
}

export async function insertReport(r: Pick<Report, "subject" | "slug" | "problem" | "comment" | "image_url" | "reported_by">) {
  const db = adminClient();
  if (!db) throw new Error("SUPABASE_SERVICE_ROLE_KEY isn't set, so reports can't be saved.");
  const { error } = await db.from("image_reports").insert(r);
  if (error) throw new Error(`Couldn't save the report: ${error.message}`);
}

export async function updateReport(id: number, status: ReportStatus) {
  const db = adminClient();
  if (!db) throw new Error("SUPABASE_SERVICE_ROLE_KEY isn't set.");
  const { error } = await db.from("image_reports")
    .update({ status, resolved_at: status === "open" ? null : new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(`Couldn't update the report: ${error.message}`);
}
