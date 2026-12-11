import type { FlightControls, PilotMode, ViewMode } from "../three/planet.ts";
import { Button } from "./ui/Button.tsx";
import styles from "./FlightDeck.module.css";

export function FlightDeck({
  flight,
  pilot,
  mode,
  cloud,
}: {
  flight: FlightControls;
  pilot: PilotMode;
  mode: ViewMode;
  cloud: boolean;
}) {
  if (mode === "transition" || mode === "subsystem") return null;
  const surface = mode === "surface";
  const flying = pilot === "flyby";
  const descending = pilot === "approach";
  return (
    <div data-sheet-no-drag role="group" aria-label="Flight controls" className={styles["deck"]}>
      {!surface && (
        <Button
          icon={flying ? "pause" : "orbit"}
          variant="ghost"
          aria-pressed={flying}
          onClick={flight.flyby}
        >
          {flying ? "Stop flyby" : "Flyby"}
        </Button>
      )}
      <Button
        icon={surface ? "chevron-up" : descending ? "close" : "chevron-down"}
        variant="primary"
        onClick={flight.transfer}
      >
        {surface
          ? "Return to orbit"
          : descending
            ? "Cancel descent"
            : cloud
              ? "Dive into clouds"
              : "Land"}
      </Button>
    </div>
  );
}
