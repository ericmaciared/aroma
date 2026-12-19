import { Button } from "@/components/ui";
import { PageTransition } from "@/components/motion";

export default function NotFound() {
  return (
    <PageTransition>
    <main className="band">
      <div className="wrap">
        <p className="label mute">Not found</p>
        <h1 style={{ marginTop: 12 }}>No perfume here.</h1>
        <p className="lead" style={{ marginTop: 20 }}>The page may have moved, or the perfume isn’t in the catalogue yet.</p>
        <div className="row"><Button href="/search">Search the catalogue</Button><Button href="/" variant="ghost">Home</Button></div>
      </div>
    </main>
    </PageTransition>
  );
}
