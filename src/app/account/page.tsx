import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileHead, ProfileHeadGhost } from "@/components/account";
import { ContentIn, PageTransition, SkeletonOut } from "@/components/motion";
import { ShelfPreview, ShelfPreviewGhost } from "@/components/shelf";
import { getHome, getShelfPerfumes } from "@/lib/catalog";
import { devAccess } from "@/lib/dev";

export const metadata = { title: "Your account" };

/** Who you are, then what you have: the profile with its signature scent, and a row of the shelf. */
export default function AccountPage() {
  return (
    <PageTransition>
      <Suspense fallback={<SkeletonOut><main role="status" aria-label="Loading your account"><ProfileHeadGhost /><ShelfPreviewGhost /></main></SkeletonOut>}>
        <ContentIn><main><Head /><ShelfPreview /></main></ContentIn>
      </Suspense>
    </PageTransition>
  );
}

async function Head() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login?next=/account");

  const [{ data: profile }, signature, { featured }, dev] = await Promise.all([
    supabase.from("profiles").select("username, display_name, bio").eq("id", claims.sub).single(),
    readSignature(supabase, claims.sub),
    getHome(),
    devAccess(),
  ]);
  return (
    <ProfileHead
      fields={{ username: profile?.username ?? "", display_name: profile?.display_name ?? "", bio: profile?.bio ?? "" }}
      email={String(claims.email ?? "")} signature={signature} known={featured} dev={dev.allowed}
    />
  );
}

/** Read on its own, so the page still works before the signature migration has run. */
async function readSignature(supabase: Awaited<ReturnType<typeof createClient>>, user: string) {
  const { data, error } = await supabase.from("profiles").select("signature").eq("id", user).single();
  if (error) {
    if (error.code) console.error("Signature scent unavailable:", error.message);
    return undefined;
  }
  return data.signature ? (await getShelfPerfumes([data.signature]))[0] ?? null : null;
}
