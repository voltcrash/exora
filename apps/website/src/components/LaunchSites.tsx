import type { ExoplanetProfile } from "@exora/contracts";
import { useEffect, useRef, useState } from "react";
import { CatalogPortrait } from "./CatalogVisual.tsx";
import styles from "./LaunchSites.module.css";

const sites = [
  ["Earth", "Alpine lake"],
  ["Mars", "Sandstone arch"],
  ["Europa", "Ice ridges"],
  ["Io", "Lava channel"],
  ["Jupiter", "Cloud flight"],
] as const;

export function LaunchSites({
  current,
  onLaunch,
}: {
  current: string;
  onLaunch: (planet: ExoplanetProfile) => void;
}) {
  const [status, setStatus] = useState<"ready" | "loading" | "failed">("ready");
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  async function travel(name: string) {
    setStatus("loading");
    try {
      const { findSolarWorld } = await import("../solar-system.ts");
      if (!live.current) return;
      const planet = findSolarWorld(name);
      if (!planet) throw Error("Landing site unavailable");
      setStatus("ready");
      onLaunch(planet);
    } catch {
      if (live.current) setStatus("failed");
    }
  }
  return (
    <nav
      data-sheet-no-drag
      className={styles["sites"]}
      aria-label="Expeditions"
      aria-busy={status === "loading"}
    >
      <p>{status === "failed" ? "Retry expedition" : "Expeditions"}</p>
      {sites.map(([name, label]) => (
        <button
          type="button"
          key={name}
          data-world={name}
          aria-label={`Fly to ${name} · ${label}`}
          aria-current={current === name ? "location" : undefined}
          disabled={current === name || status === "loading"}
          onClick={() => void travel(name)}
        >
          <i aria-hidden="true">
            <CatalogPortrait name={name} scale={1.15} />
          </i>
          <span>
            {name}
            <small>{label}</small>
          </span>
        </button>
      ))}
    </nav>
  );
}
