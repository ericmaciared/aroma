"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

function field(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

export async function signIn(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: field(form, "email"),
    password: String(form.get("password") ?? ""),
  });
  if (error) redirect(`/login?error=${encodeURIComponent(error.code ?? "unknown")}`);
  // The nav and footer live in the root layout, which the browser keeps between pages: rerun it so
  // they say "Account" straight away. refresh() leaves the cached catalogue alone.
  refresh();
  const next = field(form, "next");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/account");
}

export async function signUp(form: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: field(form, "email"),
    password: String(form.get("password") ?? ""),
    options: { emailRedirectTo: `${await origin()}/auth/callback` },
  });
  if (error) redirect(`/login?error=${encodeURIComponent(error.code ?? "unknown")}`);
  redirect("/login?check=email");
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origin()}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=google");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  refresh();
  redirect("/");
}
