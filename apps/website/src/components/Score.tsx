import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { compose } from "../score.ts";
import { Button } from "./ui/Button.tsx";

const Engine = createContext<ReturnType<typeof compose>["drive"] | null>(null);
export const useEngine = () => useContext(Engine);

const Control = createContext<ReactNode>(null);
export const ScoreButton = () => useContext(Control);

function openScore() {
  const context = new AudioContext();
  const music = compose(context);
  const visibility = () => {
    if (document.hidden) void context.suspend().catch(() => undefined);
    else void context.resume().catch(() => undefined);
  };
  document.addEventListener("visibilitychange", visibility);
  return {
    context,
    music,
    close() {
      document.removeEventListener("visibilitychange", visibility);
      music.fade();
      window.setTimeout(() => void context.close().catch(() => undefined), 150);
    },
  };
}

export function Score({
  name,
  departing,
  children,
}: {
  name: string | null;
  departing: boolean;
  children: ReactNode;
}) {
  const [sessionDrive, setSessionDrive] = useState<ReturnType<typeof compose>["drive"] | null>(
    null,
  );
  const current = useRef<ReturnType<typeof openScore> | null>(null);
  const [state, setState] = useState<"off" | "on" | "starting" | "failed">("off");
  useEffect(
    () => () => {
      current.current?.close();
      current.current = null;
    },
    [],
  );
  useEffect(() => {
    if (state === "on" && name) current.current?.music.visit(name);
  }, [name, state]);
  useEffect(() => {
    if (departing && state === "on") current.current?.music.depart();
  }, [departing, state]);
  async function toggle() {
    if (current.current) {
      current.current.close();
      current.current = null;
      setSessionDrive(null);
      setState("off");
      return;
    }
    try {
      const session = openScore();
      current.current = session;
      setState("starting");
      try {
        await session.context.resume();
        if (current.current === session) {
          setSessionDrive(() => session.music.drive);
          setState("on");
        }
      } catch {
        if (current.current !== session) return;
        session.close();
        current.current = null;
        setState("failed");
      }
    } catch {
      setState("failed");
    }
  }
  const label =
    state === "failed"
      ? "Audio unavailable. Retry soundtrack"
      : state === "on"
        ? "Mute soundtrack"
        : "Play soundtrack";
  return (
    <Control
      value={
        <Button
          aria-label={label}
          title={label}
          aria-pressed={state === "on"}
          aria-busy={state === "starting"}
          icon={state === "on" ? "music" : "music-off"}
          variant={state === "on" ? "primary" : "surface"}
          onClick={() => void toggle()}
        />
      }
    >
      <Engine value={state === "on" ? sessionDrive : null}>{children}</Engine>
    </Control>
  );
}
