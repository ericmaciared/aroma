import { Fragment, type ReactNode } from "react";

/**
 * Splits text into words that arrive one after another (see `.words` in motion.css).
 * Pass `emphasis` to set trailing words in italics. Screen readers get the plain sentence.
 */
export function Words({ text, emphasis, as: Tag = "span", className }: { text: string; emphasis?: string; as?: "h1" | "h2" | "p" | "span"; className?: string }) {
  const plain = text.split(" ");
  const em = emphasis ? emphasis.split(" ") : [];
  const all: ReactNode[] = [...plain.map((w) => w), ...em.map((w) => <em key={w}>{w}</em>)];
  return (
    <Tag className={["words", className].filter(Boolean).join(" ")} aria-label={[text, emphasis].filter(Boolean).join(" ")}>
      {all.map((w, i) => (
        <Fragment key={i}>
          <span aria-hidden style={{ ["--i" as string]: i }}>{w}</span>
          {i < all.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}
