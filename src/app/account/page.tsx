import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";
import { updateProfile } from "./actions";
import Link from "next/link";
import { devAccess } from "@/lib/dev";
import { ContentIn, PageTransition, SkeletonOut } from "@/components/motion";
import { ShelfPreview, ShelfPreviewGhost } from "@/components/shelf";
import { SubmitButton } from "@/components/ui";

export const metadata = { title: "Your account" };

export default function AccountPage(props: PageProps<"/account">) {
  return (
    <PageTransition>
      <Suspense fallback={<SkeletonOut><AccountSkeleton /></SkeletonOut>}>
        <ContentIn><div><Content {...props} /></div></ContentIn>
      </Suspense>
    </PageTransition>
  );
}

const STAT_LABELS = ["followers", "following", "in collection", "reviews"] as const;

/** The account page's shape while the session and profile load: same headings and fields, ghosted values. */
function AccountSkeleton() {
  return (
    <main className="narrow band" role="status" aria-label="Loading your account">
      <i className="ghost-line pulse" style={{ width: "55%", height: "calc(var(--type-display-size) * 0.9)" }} />
      <i className="ghost-line pulse" style={{ width: "45%", height: 14, marginTop: 16 }} />
      <div className="stats">
        {STAT_LABELS.map((label) => (
          <div key={label}><i className="ghost-line pulse" style={{ width: 36, height: 44 }} /><span className="mute">{label}</span></div>
        ))}
      </div>
      <ShelfPreviewGhost />
      <h2>Profile</h2>
      <div className="stack-form">
        {["Username", "Display name", "Bio"].map((label) => (
          <div key={label} style={{ display: "contents" }}>
            <label>{label}</label>
            <i className="ghost-field pulse" style={label === "Bio" ? { height: 96 } : undefined} />
          </div>
        ))}
        <div className="row"><i className="ghost-pill pulse" style={{ width: 128 }} /></div>
      </div>
      <div className="row"><i className="ghost-pill pulse" style={{ width: 96 }} /></div>
    </main>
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
    supabase.from("collection_items").select("*", { count: "exact", head: true }).eq("user_id", claims.sub).eq("status", "have"),
    supabase.from("reviews").select("*", { count: "exact", head: true }).eq("user_id", claims.sub),
  ]);

  const counts = [followers, following, collection, reviews].map((r) => r.count ?? 0);
  const stats = STAT_LABELS.map((label, i) => [label, counts[i]] as const);

  return (
    <main className="narrow band">
      <h1>{profile?.display_name || profile?.username || "Your account"}</h1>
      <p className="mute">Signed in as {String(claims.email ?? "")}</p>

      <div className="stats">
        {stats.map(([label, n]) => (
          <div key={label}><span className="big">{n}</span><span className="mute">{label}</span></div>
        ))}
      </div>

      <ShelfPreview />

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
        <div className="row"><SubmitButton pending="Saving…">Save profile</SubmitButton></div>
      </form>

      <div className="row">
        <form action={signOut}><SubmitButton className="button ghost" pending="Signing out…">Sign out</SubmitButton></form>
        {(await devAccess()).allowed && <Link href="/dev" className="button ghost">Dev mode</Link>}
      </div>
    </main>
  );
}
