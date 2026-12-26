import { Suspense } from "react";
import Link from "next/link";
import { PageTransition } from "@/components/motion";
import { SubmitButton } from "@/components/ui";
import { LEGAL } from "@/lib/legal";
import { signIn, signInWithGoogle, signUp } from "./actions";

export const metadata = { title: "Sign in" };

/** Known error codes only: the URL never decides what the page says. */
const ERRORS: Record<string, string> = {
  invalid_credentials: "That email and password don't match. Try again, or create an account.",
  email_not_confirmed: "Confirm your email first: the link is in your inbox.",
  user_already_exists: "There's already an account with that email. Sign in instead.",
  weak_password: "Choose a longer password, at least 8 characters.",
  over_request_rate_limit: "Too many tries. Wait a minute and try again.",
  auth: "That sign-in link expired. Try again.",
  confirm: "That confirmation link expired. Sign in to get a new one.",
  google: "Google sign-in didn't start. Try again.",
  unknown: "Something went wrong signing in. Try again.",
};

/** The form is static, so it is in the page's shell and shows the moment you navigate here; only the notices and the return path wait for the URL. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <PageTransition>
      <main className="narrow band">
        <h1>Sign in</h1>
        <p className="mute" style={{ marginTop: 16 }}>Keep your collection, follow people and write reviews.</p>

        <Suspense fallback={null}><Notices searchParams={searchParams} /></Suspense>

        <form action={signInWithGoogle}>
          <SubmitButton className="button wide" pending="Opening Google…">Continue with Google</SubmitButton>
        </form>

        <div className="divider"><span>or with email</span></div>

        <form className="stack-form">
          <Suspense fallback={<input type="hidden" name="next" value="/account" />}><NextField searchParams={searchParams} /></Suspense>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" minLength={8} required />
          <div className="row">
            <SubmitButton formAction={signIn} pending="Signing in…">Sign in</SubmitButton>
            <SubmitButton className="button ghost" formAction={signUp} pending="Creating account…">Create account</SubmitButton>
          </div>
        </form>

        {LEGAL.published && (
          <p className="mute small">
            By creating an account, with Google or by email, you agree to the <Link href="/terms">terms</Link>. The <Link href="/privacy">privacy policy</Link> says what we keep. You stay signed in on this browser until you sign out.
          </p>
        )}

        <p className="mute small"><Link href="/">Back to the directory</Link></p>
      </main>
    </PageTransition>
  );
}

async function Notices({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  return (
    <>
      {sp.check === "email" && <p className="notice">Check your email for a link to confirm your account.</p>}
      {error && <p className="notice error" role="alert">{ERRORS[error] ?? ERRORS.unknown}</p>}
    </>
  );
}

async function NextField({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const sp = await searchParams;
  return <input type="hidden" name="next" value={typeof sp.next === "string" ? sp.next : "/account"} />;
}
