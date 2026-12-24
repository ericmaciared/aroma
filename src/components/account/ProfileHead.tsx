"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { setSignature, updateProfile, type ProfileFields } from "@/app/account/actions";
import { mix } from "@/design/field";
import { accordColor } from "@/design/tokens";
import { BottleImage, BottleSilhouette, SubmitButton } from "@/components/ui";
import type { PerfumeCard } from "@/lib/catalog/types";
import { inWords } from "@/lib/shelf/analyse";
import { useCollection } from "@/lib/shelf/store";
import { SignaturePicker } from "./SignaturePicker";
import styles from "./ProfileHead.module.css";

type Props = {
  fields: ProfileFields;
  email: string;
  /** undefined when it can't be read, which hides it. */
  signature: PerfumeCard | null | undefined;
  /** Well-known perfumes to choose from before anything is typed. */
  known: PerfumeCard[];
  dev: boolean;
};

/** The top of the account page: who you are, beside your signature scent, whose colours fill the wall. Editing opens underneath. */
export function ProfileHead({ fields, email, signature: saved, known, dev }: Props) {
  const [open, setOpen] = useState<"edit" | "pick" | null>(null);
  const [signature, setShown] = useState(saved);
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  const name = fields.display_name || fields.username || "Your account";
  const toggle = (which: "edit" | "pick") => setOpen(open === which ? null : which);

  function choose(next: PerfumeCard | null) {
    const before = signature;
    setShown(next);
    setFailed(false);
    start(async () => {
      if (await setSignature(next?.slug ?? null).catch(() => false)) return;
      // If another has been chosen since, that one decides.
      setShown((now) => (now?.slug === next?.slug ? before : now));
      setFailed(true);
    });
  }

  return (
    <>
      <header className={styles.hero}>
        {signature && <i key={signature.slug} className={styles.field} style={fieldColors(signature)} aria-hidden />}
        <div className={styles.inner}>
          <div className={styles.who}>
            <h1 data-long={name.length > 14 || undefined}>{name}</h1>
            {fields.username && fields.display_name && <p className="small">@{fields.username}</p>}
            {fields.bio && <p className={styles.bio}>{fields.bio}</p>}
            <Taste />
            <button type="button" className={`button ghost ${styles.edit}`} aria-expanded={open === "edit"} aria-controls="edit-profile" onClick={() => toggle("edit")}>Edit profile</button>
          </div>
          {signature !== undefined && <div className={styles.signature}>
            <div className={styles.stage}>
              {signature
                ? <Link href={`/perfume/${signature.slug}`} aria-label={`${signature.name} by ${signature.house.name}`} className={styles.bottle}>
                    <BottleImage key={signature.slug} src={signature.image} initial={signature.house.name.charAt(0)} alt="" width={720} height={900} sizes="(max-width: 760px) 290px, 380px" preload />
                  </Link>
                : <Outline />}
            </div>
            <div className={styles.caption}>
              {signature
                ? <><span>Signature scent</span><strong>{signature.name}</strong><span>{signature.house.name}</span></>
                : <span>The one perfume that&rsquo;s most you</span>}
              <button type="button" aria-expanded={open === "pick"} aria-controls="pick-signature" onClick={() => toggle("pick")}>{signature ? "Change" : "Choose your signature"}</button>
            </div>
          </div>}
        </div>
      </header>
      {failed && <p className={`notice error ${styles.failed}`} role="alert">Your signature scent didn&rsquo;t save. Check your connection and try again.</p>}
      <Fold id="pick-signature" open={open === "pick"}><SignaturePicker open={open === "pick"} chosen={signature ?? null} known={known} onChoose={choose} /></Fold>
      <Fold id="edit-profile" open={open === "edit"}><EditProfile fields={fields} email={email} dev={dev} onSaved={() => setOpen(null)} /></Fold>
    </>
  );
}

/** The signature's three strongest accords. Smoky is the one dark family, so it's lightened to keep the text readable. */
function fieldColors({ accords }: PerfumeCard) {
  const [a, b = a, c = b] = accords.map(({ key }) => (key === "smoky" ? mix(accordColor(key), "#ffffff", 0.45) : accordColor(key)));
  return { "--a": a, "--b": b, "--c": c } as CSSProperties;
}

/** What the whole collection smells of, once it has loaded. */
function Taste() {
  const { perfumes, waiting } = useCollection();
  const line = inWords(perfumes);
  if (waiting) return <p className={styles.taste}><i className="ghost-line pulse" /></p>;
  return line && <p className={styles.taste}>Wears {line.charAt(0).toLowerCase() + line.slice(1)}</p>;
}

/** Slides open to its own height. What's inside can't be reached while it's shut. */
function Fold({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  return <div id={id} className={styles.fold} data-open={open || undefined} inert={!open}><div><div className={styles.panel}>{children}</div></div></div>;
}

function EditProfile({ fields, email, dev, onSaved }: Pick<Props, "fields" | "email" | "dev"> & { onSaved: () => void }) {
  const [state, act] = useActionState(updateProfile, { fields, error: null, saved: 0 });
  const close = useRef(onSaved);
  useEffect(() => { close.current = onSaved; });
  useEffect(() => { if (state.saved) close.current(); }, [state.saved]);
  return (
    <>
      <h2>Edit profile</h2>
      <form action={act} className={styles.form}>
        <label>Name<input name="display_name" defaultValue={state.fields.display_name} maxLength={60} autoComplete="name" /></label>
        <label>Username<input name="username" defaultValue={state.fields.username} maxLength={31} autoComplete="username" autoCapitalize="none" spellCheck={false} /></label>
        <label className={styles.wide}>About you<textarea name="bio" rows={2} defaultValue={state.fields.bio} maxLength={280} /></label>
        {state.error && <p className={`notice error ${styles.wide}`} role="alert">{state.error}</p>}
        <div className={styles.wide}><SubmitButton pending="Saving…">Save</SubmitButton></div>
      </form>
      <div className={styles.session}>
        <span className="small mute">Signed in as {email}</span>
        <form action={signOut}><SubmitButton className="button ghost" pending="Signing out…">Sign out</SubmitButton></form>
        {dev && <Link href="/dev" className="button ghost">Dev mode</Link>}
      </div>
    </>
  );
}

/** A dashed bottle where the signature will stand. */
const Outline = () => (
  <svg className={styles.outline} viewBox="0 0 150 250" aria-hidden><rect x="50" y="2" width="50" height="52" rx="4" /><path d="M60 54v18M90 54v18" /><rect x="4" y="72" width="142" height="176" rx="14" /></svg>
);

/** The same header while the session and profile load. */
export function ProfileHeadGhost() {
  return (
    <div className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.who}>
          <i className={`ghost-line pulse ${styles.ghostName}`} />
          <i className={`ghost-line pulse ${styles.ghostBio}`} />
          <p className={styles.taste}><i className="ghost-line pulse" /></p>
          <i className={`ghost-pill pulse ${styles.edit}`} style={{ width: 126 }} />
        </div>
        <div className={styles.signature}>
          <div className={styles.stage}><span className={styles.bottle}><BottleSilhouette variant="ghost" /></span></div>
          <div className={styles.caption}><i className="ghost-line pulse" /><i className="ghost-line pulse" /></div>
        </div>
      </div>
    </div>
  );
}
