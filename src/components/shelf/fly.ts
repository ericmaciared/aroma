/** Sends a copy of the page's bottle to the shelf link in the nav. Decoration only: skipped with reduced motion. */
export function flyToShelf() {
  const from = document.querySelector<HTMLImageElement>("img[data-fly-from]");
  if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Two frames, so the nav has already swapped "Sign in" for the shelf link on a first save.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const target = document.querySelector<HTMLElement>("[data-shelf-count]");
    if (!target) return;
    const a = from.getBoundingClientRect(), b = target.getBoundingClientRect();
    const bottle = new Image();
    bottle.src = from.currentSrc || from.src;
    bottle.alt = "";
    Object.assign(bottle.style, { position: "fixed", zIndex: "50", pointerEvents: "none", objectFit: "contain", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    document.body.append(bottle);
    const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
    const flight = bottle.animate([
      { transform: "none" },
      { transform: `translate(${x * 0.25}px, ${y * 0.1 - 30}px) scale(0.8)`, offset: 0.35 },
      { transform: `translate(${x}px, ${y}px) scale(0.03)`, opacity: 0.6 },
    ], { duration: 760, easing: "cubic-bezier(0.5, 0, 0.2, 1)" });
    const done = () => bottle.remove();
    flight.oncancel = done;
    flight.onfinish = () => { done(); target.animate([{ transform: "scale(1)" }, { transform: "scale(1.5)" }, { transform: "scale(1)" }], { duration: 360 }); };
  }));
}
