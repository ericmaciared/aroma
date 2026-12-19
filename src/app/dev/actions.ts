"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { DEV_COOKIE, devAccess } from "@/lib/dev";

async function guard() {
  if (!(await devAccess()).allowed) notFound();
}

/** Shows or hides the dev bar and the perfume panels, for this browser. */
export async function toggleOverlay() {
  await guard();
  const jar = await cookies();
  if (jar.get(DEV_COOKIE)?.value === "1") jar.delete(DEV_COOKIE);
  else jar.set(DEV_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/" });
}

/** Drops the cached catalogue, so the pages read the database again (after a load, say). */
export async function refreshCatalogue() {
  await guard();
  updateTag("catalog");
}
