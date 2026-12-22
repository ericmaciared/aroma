/** Where the bottle is inside its image, as shares of the image's width and height. */
export type Box = { x: number; y: number; w: number; h: number };

/** A typical bottle in the frames scripts/normalize-bottles.py makes: used until one has been measured. */
export const STANDARD_BOX: Box = { x: 0.26, y: 0.155, w: 0.48, h: 0.7 };

const W = 144, H = 180;

/** Finds the bottle in a loaded cut-out by its transparent margin. Needs a same-origin image, which next/image gives. */
export function measureBottle(img: HTMLImageElement): Box {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, W, H);
    const { data } = ctx.getImageData(0, 0, W, H);
    let left = W, right = -1, top = H, bottom = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 40) {
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
    if (right < left || bottom < top) return STANDARD_BOX;
    return { x: left / W, y: top / H, w: (right - left + 1) / W, h: (bottom - top + 1) / H };
  } catch {
    return STANDARD_BOX;
  }
}
