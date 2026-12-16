"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updateProfile(form: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const { error } = await supabase
    .from("profiles")
    .update({
      username: username || null,
      display_name: String(form.get("display_name") ?? "").trim() || null,
      bio: String(form.get("bio") ?? "").trim() || null,
    })
    .eq("id", userId);

  if (error) redirect(`/account?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/account");
  redirect("/account?saved=1");
}
