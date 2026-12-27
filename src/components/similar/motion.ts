/** Motion the map's CSS can't do alone. Nothing here runs when the device asks for less motion. */
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts every `data-count` number inside an element up to its value. */
export function countUp(el: Element, wait = 0) {
  if (calm()) return;
  for (const x of el.querySelectorAll<HTMLElement>("[data-count]")) {
    const to = Number(x.dataset.count);
    const start = performance.now() + wait;
    const step = (now: number) => {
      const k = x.isConnected ? Math.min(1, Math.max(0, (now - start) / 600)) : 1;
      x.textContent = String(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    x.textContent = "0";
    requestAnimationFrame(step);
  }
}

/** Sends a spark along a branch's line, from the first perfume to the branch. */
export function spark(branch: SVGGElement) {
  const line = branch.querySelector("path");
  if (calm() || !line?.getAttribute("d")) return;
  branch.querySelector("[data-spark]")?.remove();
  const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  dot.setAttribute("r", "6");
  dot.setAttribute("data-spark", "");
  branch.append(dot);
  const start = performance.now();
  const step = (now: number) => {
    if (!dot.isConnected) return;
    const k = Math.min(1, Math.max(0, (now - start) / 480));
    const eased = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
    const at = line.getPointAtLength(line.getTotalLength() * eased);
    dot.setAttribute("cx", String(at.x));
    dot.setAttribute("cy", String(at.y));
    if (k < 1) requestAnimationFrame(step);
    else dot.remove();
  };
  requestAnimationFrame(step);
}
