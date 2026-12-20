import styles from "./Dev.module.css";

/** Loading placeholders for the dev dashboard, shaped like what's coming: rows of panels, or a grid of image tiles. */
export function DevSkeleton({ variant = "rows", label = "Loading" }: { variant?: "rows" | "tiles" | "head"; label?: string }) {
  if (variant === "head")
    return (
      <div className={styles.skelHead} role="status" aria-label="Checking access">
        <div><i className="ghost-line pulse" style={{ width: 120, height: 12 }} /><i className="ghost-line pulse" style={{ width: 260, height: 12, marginTop: 8 }} /></div>
        <div className="row" style={{ marginBlock: 0 }}><i className="ghost-pill pulse" style={{ width: 120 }} /><i className="ghost-pill pulse" style={{ width: 200 }} /></div>
      </div>
    );
  return (
    <div role="status" aria-label={label} className={styles.skel}>
      <i className="ghost-line pulse" style={{ width: 180, height: 22 }} />
      {variant === "tiles" ? (
        <div className={styles.skelTiles}>{Array.from({ length: 12 }, (_, i) => <i key={i} className={`${styles.skelTile} pulse`} />)}</div>
      ) : (
        <div className={styles.skelRows}>{[0, 1, 2, 3].map((i) => <i key={i} className={`${styles.skelRow} pulse`} />)}</div>
      )}
    </div>
  );
}
