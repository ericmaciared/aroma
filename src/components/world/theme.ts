import type { Colors } from "./engine";

/** The theme's colours as the canvas needs them: resolved rgb(), whatever light-dark() picks. */
export function readColors(el: HTMLElement): Colors {
  const probe = document.createElement("span");
  el.appendChild(probe);
  const read = (v: string) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  const c = { ink: read("--color-ink"), stone: read("--color-stone"), paper: read("--color-paper"), mute: read("--color-mute"), line: read("--color-line"), font: getComputedStyle(document.body).fontFamily };
  probe.remove();
  return c;
}
