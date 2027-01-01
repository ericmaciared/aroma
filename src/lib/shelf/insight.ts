import type { Against } from "@/lib/catalog";
import type { PerfumeCard } from "@/lib/catalog/types";
import { ADJECTIVE } from "./analyse";

/** From here up two perfumes are close, and below the second they have little in common. Typical best matches are around 60. */
const CLOSE = 50, FAR = 30;

const list = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
const lower = (notes: string[], max: number) => notes.slice(0, max).map((n) => n.toLowerCase());
const article = (word: string) => (/^[aeiou]/.test(word) ? "an" : "a");

/**
 * What a perfume would bring to someone's collection, in two or three short sentences. Every one follows from the accords and notes of what
 * they own, so nothing here is a guess about the person.
 */
export function insight(perfume: Pick<PerfumeCard, "slug" | "accords">, owned: PerfumeCard[], { closest, fresh }: Against): string {
  const have = owned.some((p) => p.slug === perfume.slug), others = owned.filter((p) => p.slug !== perfume.slug);
  const near = closest[0];
  if (have) {
    if (!near) return "You already have this one. It’s the only bottle on your shelf so far.";
    return near.alike >= CLOSE
      ? `You already have this one. ${near.name} is the closest to it on your shelf, and they’re ${near.alike}% alike.`
      : `You already have this one. Nothing else you own is very close to it. The nearest is ${near.name}, ${near.alike}% alike.`;
  }
  if (!near) return "";
  const said: string[] = [];
  const shared = lower(near.shared, 3);
  if (near.alike >= CLOSE) said.push(`It’s close to your ${near.name}: ${near.alike}% alike${shared.length ? `, with ${list(shared)} in both` : ""}.`);
  else if (near.alike >= FAR) said.push(`The closest thing you own is ${near.name}, ${near.alike}% alike.`);
  else said.push(`Nothing you own is much like it. The closest is ${near.name}, only ${near.alike}% alike.`);

  const main = perfume.accords[0]?.key;
  if (main) {
    const same = others.filter((p) => p.accords.slice(0, 3).some((a) => a.key === main)).length, word = ADJECTIVE[main];
    if (!same) said.push(`It would be your first ${word} perfume.`);
    else if (same >= 3 && same > others.length / 2) said.push(`You have ${same} ${word} perfumes already.`);
  }
  const news = lower(fresh, 2);
  if (news.length) said.push(`Nothing on your shelf has ${news.length > 1 ? news.join(" or ") : `${article(news[0])} ${news[0]} note`}.`);
  return said.join(" ");
}
