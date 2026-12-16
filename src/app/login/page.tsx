import { Suspense } from "react";
import Link from "next/link";
import { signIn, signInWithGoogle, signUp } from "./actions";

export const metadata = { title: "Sign in" };

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <Suspense fallback={<main className="narrow band" />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const next = typeof sp.next === "string" ? sp.next : "/account";
  const checkEmail = sp.check === "email";

  return (
    <main className="narrow band">
      <h1>Sign in</h1>
      <p className="mute">Keep your collection, follow people and write reviews.</p>

      {checkEmail && <p className="notice">Check your email for a link to confirm your account.</p>}
      {error && <p className="notice error">Sign in failed: {error === "auth" ? "the link expired, try again" : error}</p>}

      <form action={signInWithGoogle}>
        <button className="button wide">Continue with Google</button>
      </form>

      <div className="divider"><span>or with email</span></div>

      <form className="stack-form">
        <input type="hidden" name="next" value={next} />
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" minLength={8} required />
        <div className="row">
          <button className="button" formAction={signIn}>Sign in</button>
          <button className="button ghost" formAction={signUp}>Create account</button>
        </div>
      </form>

      <p className="mute small"><Link href="/">Back to the directory</Link></p>
    </main>
  );
}
