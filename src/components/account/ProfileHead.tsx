"use client";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { signOut } from "@/app/login/actions";
import { setSignature, updateProfile, type ProfileFields } from "@/app/account/actions";
import { mix } from "@/design/field";
import { accordColor } from "@/design/tokens";
import { useLean } from "@/components/motion";
import { BottleImage, BottleSilhouette, SubmitButton } from "@/components/ui";
import type { PerfumeCard } from "@/lib/catalog/types";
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

type Panel = "edit" | "pick";

/**
 * The top of the account page: your name and your signature scent standing on one ledge, in that scent's colours.
 * Changing either happens under the ledge, where what you do shows on it at once.
 */
export function ProfileHead({ fields, email, signature: saved, known, dev }: Props) {
  const [open, setOpen] = useState<Panel | null>(null);
  const [signature, setShown] = useState(saved);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [, start] = useTransition();
  const hero = useLean<HTMLElement>();
  const opened = useRef<Panel | null>(null);
  const display = open === "edit" && draft !== null ? draft.trim() : fields.display_name;
  const name = display || fields.username || "Your account";

  // Opening moves to the panel with the ledge above it in view; closing goes back to the button that opened it.
  useEffect(() => {
    const from = opened.current;
    opened.current = open;
    if (open) {
      document.getElementById(PANEL[open])?.querySelector("h2")?.focus({ preventScroll: true });
      hero.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    } else if (from) hero.current?.querySelector<HTMLElement>(`[aria-controls="${PANEL[from]}"]`)?.focus({ preventScroll: true });
  }, [open, hero]);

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

  const opener = (which: Panel) => ({ type: "button" as const, "aria-expanded": open === which, "aria-controls": PANEL[which], onClick: () => setOpen(which) });
  const close = <button type="button" className={styles.link} onClick={() => setOpen(null)}>Close</button>;

  return (
    <header ref={hero} className={`on-wall ${styles.hero}`} data-open={open || undefined} onKeyDown={(e) => { if (e.key === "Escape") setOpen(null); }}>
      <Field signature={signature} />
      <div className={styles.scene} style={fit(name)} data-hangs={/[gjpqyQ,_]/.test(name) || undefined}>
        <div className={styles.ledge}>
          <h1 className={styles.name}>{inLines(name).map((line, i) => <span key={i} style={{ "--i": i } as CSSProperties}>{line} </span>)}</h1>
          {signature !== undefined && (
            <div className={styles.stage}>
              {signature
                ? <Link key={signature.slug} href={signature.hidden ? "/account/shelf" : `/perfume/${signature.slug}`} aria-label={`${signature.name} by ${signature.house.name}`} className={styles.stand}>
                    <span className={styles.bottle}><BottleImage src={signature.image} initial={signature.house.name.charAt(0)} alt="" width={720} height={900} sizes="(max-width: 760px) 400px, 580px" preload /></span>
                  </Link>
                : <Outline />}
            </div>
          )}
        </div>

        <div className={styles.floor}>
          {failed && <p className={`notice error ${styles.failed}`} role="alert">Your signature scent didn&rsquo;t save. Check your connection and try again.</p>}
          <Fold open={!open}>
            <div className={styles.details}>
              <div className={styles.about}>
                {fields.username && display && <p className="small">@{fields.username}</p>}
                {fields.bio && <p className={styles.bio}>{fields.bio}</p>}
                <button {...opener("edit")} className="button ghost">Edit profile</button>
              </div>
              {signature !== undefined && (
                <div className={styles.caption}>
                  {signature
                    ? <><p className="label">Your signature</p><p className={styles.scent}>{signature.name}</p><p className="small">{signature.house.name}</p><button {...opener("pick")} className={styles.link}>Change</button></>
                    : <><p className={styles.scent}>Which perfume is <em>most you?</em></p><button {...opener("pick")} className="button">Choose your signature</button></>}
                </div>
              )}
            </div>
          </Fold>
          <Fold id={PANEL.pick} open={open === "pick"}><SignaturePicker open={open === "pick"} chosen={signature ?? null} known={known} onChoose={choose} close={close} /></Fold>
          <Fold id={PANEL.edit} open={open === "edit"}><EditProfile fields={fields} email={email} dev={dev} onName={setDraft} onSaved={() => { setOpen(null); setDraft(null); }} close={close} /></Fold>
        </div>
      </div>
    </header>
  );
}

const PANEL: Record<Panel, string> = { edit: "edit-profile", pick: "pick-signature" };

/** A long name stands in two lines, broken at the space nearest its middle. */
function inLines(name: string) {
  if (name.length <= 10) return [name];
  const middle = (i: number) => Math.abs(i - name.length / 2);
  const at = [...name.matchAll(/\s+/g)].map((m) => m.index).sort((a, b) => middle(a) - middle(b))[0];
  return at === undefined ? [name] : [name.slice(0, at), name.slice(at).trim()];
}

/** The name fills its side of the ledge whatever its length: how wide its longest line is, in ems of the display face, and how many lines. */
function fit(name: string) {
  const wide = (line: string) => [...line].reduce((sum, c) => sum + (/[MWmw]/.test(c) ? 0.68 : /[ijlftI.,' ]/.test(c) ? 0.25 : /[A-Z]/.test(c) ? 0.5 : 0.42), 0);
  const lines = inLines(name);
  return { "--wide": Math.max(1, ...lines.map(wide)).toFixed(2), "--lines": lines.length } as CSSProperties;
}

/** The signature's colours. A new one washes in over the last, so the page never blinks back to the bare wall. */
function Field({ signature }: { signature: PerfumeCard | null | undefined }) {
  const [now, setNow] = useState(signature);
  const [before, setBefore] = useState<typeof signature>();
  if (now?.slug !== signature?.slug) { setBefore(now); setNow(signature); }
  return (
    <div className={styles.field} aria-hidden>
      <div className="drift">
        {before !== undefined && <i data-under style={before ? fieldColors(before) : undefined} />}
        <i key={now?.slug ?? "none"} style={now ? fieldColors(now) : undefined} />
      </div>
    </div>
  );
}

/** The signature's three strongest accords. Smoky is the one dark family, so it's lightened to keep the text readable. */
function fieldColors({ accords }: PerfumeCard) {
  const [a, b = a, c = b] = accords.map(({ key }) => (key === "smoky" ? mix(accordColor(key), "#ffffff", 0.45) : accordColor(key)));
  return { "--a": a, "--b": b, "--c": c } as CSSProperties;
}

/** Slides open to its own height. What's inside can't be reached while it's shut. */
function Fold({ id, open, children }: { id?: string; open: boolean; children: ReactNode }) {
  return <div id={id} className={styles.fold} data-open={open || undefined} inert={!open}><div>{children}</div></div>;
}

type EditProps = Pick<Props, "fields" | "email" | "dev"> & { onName: (name: string) => void; onSaved: () => void; close: ReactNode };

function EditProfile({ fields, email, dev, onName, onSaved, close: closeButton }: EditProps) {
  const [state, act] = useActionState(updateProfile, { fields, error: null, saved: 0 });
  const close = useRef(onSaved);
  useEffect(() => { close.current = onSaved; });
  useEffect(() => { if (state.saved) close.current(); }, [state.saved]);
  return (
    <div className={styles.panel}>
      <div className={styles.panelHead}><h2 tabIndex={-1}>Edit profile</h2>{closeButton}</div>
      <form action={act} className={styles.form}>
        <label>Name<input name="display_name" defaultValue={state.fields.display_name} onChange={(e) => onName(e.target.value)} maxLength={60} autoComplete="name" /></label>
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
    </div>
  );
}

/** A dashed bottle where the signature will stand. */
const Outline = () => (
  <svg className={styles.outline} viewBox="0 0 150 250" aria-hidden><rect x="50" y="2" width="50" height="52" rx="4" /><path d="M60 54v18M90 54v18" /><rect x="4" y="72" width="142" height="176" rx="14" /></svg>
);

/** The same header while the session and profile load. */
export function ProfileHeadGhost() {
  return (
    <div className={`on-wall ${styles.hero}`}>
      <div className={styles.scene}>
        <div className={styles.ledge}>
          <i className={`ghost-line pulse ${styles.ghostName}`} />
          <div className={styles.stage}><span className={styles.stand}><span className={styles.bottle}><BottleSilhouette variant="ghost" /></span></span></div>
        </div>
        <div className={styles.floor}>
          <div className={styles.details}>
            <div className={styles.about}><i className={`ghost-line pulse ${styles.ghostBio}`} /><i className="ghost-pill pulse" style={{ width: 126 }} /></div>
            <div className={styles.caption}><i className={`ghost-line pulse ${styles.ghostScent}`} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
