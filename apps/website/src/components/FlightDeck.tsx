import { SurveyMap } from "./SurveyMap.tsx";
import { useEngine } from "./Score.tsx";
import { useEffect, useState } from "react";
import type { DriveView } from "../drive.ts";
import type { FlightControls, PilotMode, ViewMode } from "../three/planet.ts";
import { Button } from "./ui/Button.tsx";
import styles from "./FlightDeck.module.css";

export function FlightDeck({
  view,
  flight,
  pilot,
  mode,
  cloud,
}: {
  view: DriveView;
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
      {surface && view === "walk" && (
        <Button
          variant="ghost"
          icon="play"
          title="Board vehicle (V)"
          onClick={() => flight.view("chase")}
        >
          {cloud ? "Pilot" : "Drive"}
        </Button>
      )}
      {surface && view !== "walk" && (
        <>
          <Instruments flight={flight} cloud={cloud} inside={view === "cockpit"} />
          <Button variant="ghost" title="Exit vehicle (V)" onClick={() => flight.view("walk")}>
            {cloud ? "Exit" : "Walk"}
          </Button>
          <Button
            variant="ghost"
            title="Change camera (C)"
            onClick={() => flight.view(view === "chase" ? "cockpit" : "chase")}
          >
            {view === "chase" ? "Cockpit" : "Chase"}
          </Button>
        </>
      )}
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
        aria-label={surface ? "Return to orbit" : undefined}
        icon={surface ? "chevron-up" : descending ? "close" : "chevron-down"}
        variant="primary"
        onClick={flight.transfer}
      >
        {surface
          ? view === "walk"
            ? "Return to orbit"
            : "Orbit"
          : descending
            ? "Cancel descent"
            : cloud
              ? "Dive into clouds"
              : "Land"}
      </Button>
    </div>
  );
}

function Instruments({
  flight,
  cloud,
  inside,
}: {
  flight: FlightControls;
  cloud: boolean;
  inside: boolean;
}) {
  const engine = useEngine();
  useEffect(() => () => engine?.(null, cloud, inside), [engine, cloud, inside]);
  const [reading, setReading] = useState(flight.readout);
  useEffect(() => {
    const timer = window.setInterval(() => setReading(flight.readout()), 120);
    return () => window.clearInterval(timer);
  }, [flight]);
  useEffect(() => {
    engine?.(reading.speed, cloud, inside);
  }, [engine, reading.speed, cloud, inside]);
  const bearing = ((Math.round((reading.heading * 180) / Math.PI) % 360) + 360) % 360;
  return (
    <>
      <SurveyMap flight={flight} reading={reading} />
      <div className={styles["controls"]}>
        <div className={styles["dial"]}>
          <span>{Math.abs(reading.speed * 3.6).toFixed(1)} km/h</span>
          <span>{String(bearing).padStart(3, "0")}°</span>
        </div>
        {(
          [
            ["KeyA", "Steer left", "chevron-left"],
            ["KeyD", "Steer right", "chevron-right"],
            ["KeyS", "Reverse", "chevron-down"],
            ["KeyW", "Accelerate", "chevron-up"],
          ] as const
        ).map(([code, label, icon]) => (
          <Button
            key={code}
            icon={icon}
            variant="surface"
            title={label}
            aria-label={label}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              flight.input(code, true);
            }}
            onLostPointerCapture={() => flight.input(code, false)}
            onKeyDown={(event) => {
              if (event.key === " " || event.key === "Enter") flight.input(code, true);
            }}
            onKeyUp={() => flight.input(code, false)}
            onBlur={() => flight.input(code, false)}
          />
        ))}
      </div>
    </>
  );
}
