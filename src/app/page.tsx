import { Button } from "@/components/ui";

export default function Home() {
  return (
    <main className="band">
      <div className="wrap">
        <h1>Every perfume, in one open room.</h1>
        <p className="lead" style={{ marginTop: 20 }}>The directory is being built. Accounts work already, and the design system is live.</p>
        <div className="row"><Button href="/design">See the design system</Button><Button href="/login" variant="ghost">Sign in</Button></div>
      </div>
    </main>
  );
}
