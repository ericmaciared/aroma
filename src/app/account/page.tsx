import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { updateProfile } from "./actions";
import Link from "next/link";
import { devAccess } from "@/lib/dev";

export const metadata = { title: "Your account" };

export default function AccountPage(props: PageProps<"/account">) {
  return (
    <Suspense fallback={<main className="narrow band" />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/account">) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login?next=/account");

  const [{ data: profile }, followers, following, collection, reviews] = await Promise.all([
    supabase.from("profiles").select("username, display_name, bio").eq("id", claims.sub).single(),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", claims.sub),
    supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", claims.sub),
    supabase.from("collection_items").select("*", { count: "exact", head: true }).eq("user_id", claims.sub),
    supabase.from("reviews").select("*", { count: "exact", head: true }).eq("user_id", claims.sub),
  ]);

  const stats = [
    ["followers", followers.count ?? 0],
    ["following", following.count ?? 0],
    ["in collection", collection.count ?? 0],
    ["reviews", reviews.count ?? 0],
  ] as const;

  return (
    <main className="narrow band">
      <h1>{profile?.display_name || profile?.username || "Your account"}</h1>
      <p className="mute">Signed in as {String(claims.email ?? "")}</p>

      <div className="stats">
        {stats.map(([label, n]) => (
          <div key={label}><span className="big">{n}</span><span className="mute">{label}</span></div>
        ))}
      </div>

      {sp.saved && <p className="notice">Profile saved.</p>}
      {typeof sp.error === "string" && <p className="notice error">{sp.error}</p>}

      <h2>Profile</h2>
      <form action={updateProfile} className="stack-form">
        <label htmlFor="username">Username</label>
        <input id="username" name="username" defaultValue={profile?.username ?? ""} pattern="[a-z0-9_]{3,30}" title="3 to 30 lowercase letters, numbers or underscores" />
        <label htmlFor="display_name">Display name</label>
        <input id="display_name" name="display_name" defaultValue={profile?.display_name ?? ""} maxLength={60} />
        <label htmlFor="bio">Bio</label>
        <textarea id="bio" name="bio" rows={3} defaultValue={profile?.bio ?? ""} maxLength={280} />
        <div className="row"><button className="button">Save profile</button></div>
      </form>

      <div className="row">
        <form action={signOut}><button className="button ghost">Sign out</button></form>
        {(await devAccess()).allowed && <Link href="/dev" className="button ghost">Dev mode</Link>}
      </div>
    </main>
  );
}
