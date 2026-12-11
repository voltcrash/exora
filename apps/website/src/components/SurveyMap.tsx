import { useEffect, useRef } from "react";
import { HOME_RADIUS, MAP_SIZE, RANGE, reliefMap } from "../field-survey.ts";
import type { FlightControls } from "../three/planet.ts";
import styles from "./FlightDeck.module.css";
export function SurveyMap({
  flight,
  reading,
}: {
  flight: FlightControls;
  reading: ReturnType<FlightControls["readout"]>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const map = ctx.createImageData(MAP_SIZE, MAP_SIZE);
    map.data.set(reliefMap(flight.height));
    ctx.putImageData(map, 0, 0);
  }, [flight]);
  const { survey, heading, x, z } = reading;
  const { stage, trail, range, bearing, home } = survey;
  const outbound = stage === "outbound";
  const complete = stage === "complete";
  return (
    <aside aria-label="Surface survey" className={styles["survey"]}>
      <div>
        <canvas ref={canvas} width={MAP_SIZE} height={MAP_SIZE} aria-hidden="true" />
        <svg
          viewBox={`-${MAP_SIZE / 2} -${MAP_SIZE / 2} ${MAP_SIZE} ${MAP_SIZE}`}
          aria-hidden="true"
        >
          <circle
            cx={home.x}
            cy={home.z}
            r={outbound ? RANGE : HOME_RADIUS}
            fill="none"
            stroke="#ffdeba"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          <polyline
            points={trail.map((p) => `${p.x},${p.z}`).join(" ")}
            fill="none"
            stroke="#82efe0"
            strokeWidth="3"
          />
          <circle cx={home.x} cy={home.z} r="5" fill="#ffdeba" />
          <path
            d="M0 -12 L9 10 L0 6 L-9 10Z"
            fill="white"
            stroke="#091624"
            strokeWidth="2"
            transform={`translate(${x} ${z}) rotate(${(heading * 180) / Math.PI})`}
          />
        </svg>
      </div>
      <strong role="status">
        {complete ? "Survey complete" : outbound ? `Reach ${RANGE} m` : "Return to base"}
      </strong>
      <span>
        Base · {Math.round(range)} m{range >= 1 ? ` · ${bearing}°` : ""}
      </span>
    </aside>
  );
}
