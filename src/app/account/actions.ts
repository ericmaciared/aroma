"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function account() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login?next=/account");
  return { supabase, id: data.claims.sub };
}

export type ProfileFields = { username: string; display_name: string; bio: string };
/** What was sent, so a form with a mistake in it keeps what was typed. `saved` counts up, so every save is noticed. */
export type ProfileState = { fields: ProfileFields; error: string | null; saved: number };

export async function updateProfile(before: ProfileState, form: FormData): Promise<ProfileState> {
  const { supabase, id } = await account();
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const fields = { username: text("username").toLowerCase().replace(/^@/, ""), display_name: text("display_name"), bio: text("bio") };
  const fail = (error: string) => ({ ...before, fields, error });

  if (fields.username && !/^[a-z0-9_]{3,30}$/.test(fields.username)) return fail("A username is 3 to 30 letters, numbers or underscores.");
  if (fields.display_name.length > 60 || fields.bio.length > 280) return fail("That's a little too long. Names go up to 60 characters, and the text about you up to 280.");

  const { error } = await supabase
    .from("profiles")
    .update({ username: fields.username || null, display_name: fields.display_name || null, bio: fields.bio || null })
    .eq("id", id);
  if (error?.code === "23505") return fail("Someone already has that username. Try another.");
  if (error) {
    console.error("Profile not saved:", error.message);
    return fail("That didn't save. Try again.");
  }
  revalidatePath("/account");
  return { fields, error: null, saved: before.saved + 1 };
}

/** Sets the signature scent, or removes it with null. Answers whether it was saved. */
export async function setSignature(slug: string | null): Promise<boolean> {
  const { supabase, id } = await account();
  const { error } = await supabase.from("profiles").update({ signature: slug === null ? null : String(slug) }).eq("id", id);
  if (error) {
    console.error("Signature not saved:", error.message);
    return false;
  }
  revalidatePath("/account");
  return true;
}
