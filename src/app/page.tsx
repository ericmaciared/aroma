import Link from "next/link";

export default function Home() {
  return (
    <main className="band">
      <div className="wrap">
        <h1>Perfumes you can see before you smell them</h1>
        <p className="lead mute">
          The directory is being built. Accounts work already: sign in to set up your profile.
          The visual prototype lives in <code>design/prototype.html</code>.
        </p>
        <div className="row">
          <Link className="button" href="/login">Sign in or create an account</Link>
        </div>
      </div>
    </main>
  );
}
