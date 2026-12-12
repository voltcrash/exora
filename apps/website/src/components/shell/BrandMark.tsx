import styles from "./shell.module.css";

/** A world on its orbit, the orbiting moon lit by whatever star the view is under. */
export const BrandMark = ({ size = 28 }: { size?: number }) => (
  <svg
    className={styles["brand-mark"]}
    width={size}
    height={size}
    viewBox="0 0 28 28"
    aria-hidden="true"
  >
    <ellipse
      className={styles["brand-orbit"]}
      cx="14"
      cy="14"
      rx="14"
      ry="5.4"
      transform="rotate(-32 14 14)"
    />
    <circle className={styles["brand-world"]} cx="14" cy="14" r="7.6" />
    <circle className={styles["brand-moon"]} cx="22.4" cy="4.4" r="1.8" />
  </svg>
);
