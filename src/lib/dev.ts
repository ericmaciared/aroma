import { cache } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Cookie that shows the dev overlays (the bar and the perfume panels) for someone with dev access. */
export const DEV_COOKIE = "aroma-dev";

export type DevAccess = {
  /** Can open /dev. */
  allowed: boolean;
  /** Allowed, and the overlays are switched on. */
  on: boolean;
  /** Why access was given: running `next dev`, or the signed-in email is in DEV_EMAILS. */
  via: "local" | "allowlist" | null;
  email: string | null;
};

const allowlist = () => (process.env.DEV_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

/**
 * Who gets dev mode. Always on when running `bun run dev`. On a deployment, only for signed-in
 * accounts whose email is listed in DEV_EMAILS (comma separated). Reads cookies, so call it
 * inside a Suspense boundary.
 */
export const devAccess = cache(async (): Promise<DevAccess> => {
  const jar = await cookies();
  let email: string | null = null;
  try {
    const { data } = await (await createClient()).auth.getClaims();
    if (typeof data?.claims?.email === "string") email = data.claims.email.toLowerCase();
  } catch {
    // Supabase not configured or unreachable: no account, so only local dev gets in.
  }
  const via = process.env.NODE_ENV === "development" ? "local" : email && allowlist().includes(email) ? "allowlist" : null;
  const allowed = via !== null;
  return { allowed, on: allowed && jar.get(DEV_COOKIE)?.value === "1", via, email };
});

/** Whether to draw the dev overlays. Skips the account check when the cookie isn't set, which is almost always. */
export async function devOverlayOn() {
  if ((await cookies()).get(DEV_COOKIE)?.value !== "1") return false;
  return (await devAccess()).on;
}

/** For dev pages and actions: the access, or a 404 for everyone else. */
export async function requireDev() {
  const access = await devAccess();
  if (!access.allowed) notFound();
  return access;
}
