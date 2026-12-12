import { globeGeometry } from "./globe-geometry.ts";
import { createSurvey } from "../field-survey.ts";
import { drive, type DriveView } from "../drive.ts";
import { createVehicle } from "./vehicle.ts";
import type { ExoplanetProfile } from "@exora/contracts";
import { deriveTidalLocking, type WorldRecipe } from "@exora/worldgen";
import { Color, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector2, Vector3 } from "three";
import { easeAway, SURFACE_SWAP_AT, SURFACE_TRANSITION_MS } from "../travel-transition.ts";
import { skyViewpointFrom } from "../sky-catalog.ts";
import { createPlanetGlobe } from "./planet-globe.ts";
import { loadTerrainScans } from "./terrain-scans.ts";
import { loadPlanetFields } from "./planet-fields.ts";
import { createLandscape, siteSun, type LandscapeTerrain } from "./landscape.ts";
import { cloudDeckGeology, deriveSurfaceGeology } from "../surface-geology.ts";
import { SURFACE_EYE_HEIGHT, SURFACE_WALK_LIMIT } from "../surface-landing.ts";
import { SURFACE_GRID_RESOLUTION } from "../surface-vista-baking.ts";
import { runTerrainJob } from "../terrain-worker-client.ts";
import type { Observatory, Observation } from "./observatory.ts";

export type ViewMode = "orbit" | "surface" | "transition" | "subsystem";
export type PilotMode = "manual" | "flyby" | "approach";
export interface FlightControls {
  view: (next: DriveView) => void;
  height: (x: number, z: number) => number;
  readout: () => {
    speed: number;
    heading: number;
    x: number;
    z: number;
    survey: ReturnType<ReturnType<typeof createSurvey>["record"]>;
  };
  input: (code: string, down: boolean) => void;
  flyby: () => void;
  transfer: () => void;
}
interface PlanetOptions {
  onDriveView?: (view: DriveView) => void;
  onControls?: (controls: FlightControls) => void;
  onPilot?: (pilot: PilotMode) => void;
  planet: ExoplanetProfile;
  recipe: WorldRecipe;
  signal?: AbortSignal;
  onViewModeChange: (mode: ViewMode) => void;
  onSelectHostStar?: () => void;
  onFirstFrame(): void;
}

export async function createPlanetWorld(
  host: Observatory,
  options: PlanetOptions,
): Promise<Observation> {
  const { planet, recipe, onViewModeChange, signal } = options;
  const fields = await loadPlanetFields(
    recipe.renderer === "rocky",
    [planet],
    false,
    host.profile.tier === "desktop" && !planet.solarSystem,
  );
  if (signal?.aborted) {
    fields.dispose();
    signal.throwIfAborted();
  }
  const { camera, controls, canvas } = host;
  const globe = createPlanetGlobe(
    recipe,
    fields.surface,
    fields.flow,
    host.profile.planetSegments,
    {
      identity: planet.solarSystem,
      model: fields.models.get(planet.name.toLowerCase()),
    },
  );
  const hours =
    planet.solarSystem?.rotationPeriodHours ??
    (planet.source.table === "procedural"
      ? null
      : (deriveTidalLocking(planet)?.rotationPeriodDays ?? 0) * 24);
  const spin = hours
    ? Math.sign(hours) * Math.min(0.22, Math.max(0.008, 0.085 * (24 / Math.abs(hours)) ** 0.32))
    : recipe.rotationSpeed;
  const root = new Group(),
    space = new Group();
  const radius = recipe.radiusSceneUnits;
  const distance = Math.max(3.6 * radius, globe.extent * 3.2);
  const neutralSurface =
    planet.solarSystem?.surfaceStatus === "unresolved" ||
    planet.solarSystem?.surfaceStatus === "modeled";
  const nearDistance = (neutralSurface ? globe.extent : radius) * 1.28;
  const terrainPrepareDistance = distance * 0.96;
  const descentDistance = distance * 0.76;
  const sun = new Mesh(
    globeGeometry(Math.max(0.4, recipe.star.radiusSceneUnits * 0.6), 28),
    new MeshBasicMaterial({ color: new Color().setRGB(...recipe.star.color, SRGBColorSpace) }),
  );
  sun.position
    .set(-0.72, 0.39, 0.58)
    .normalize()
    .multiplyScalar(37 * radius);
  space.add(sun, globe.root);
  root.add(space);
  let surface: ReturnType<typeof createLandscape> | null = null;
  const surfaceAbort = new AbortController();
  let surfaceTerrain: LandscapeTerrain | null = null;
  let scans: Awaited<ReturnType<typeof loadTerrainScans>> = null;
  let terrainStarted = false;
  let terrainError: Error | undefined;

  function prepareTerrain() {
    terrainStarted = true;
    const identity = planet.solarSystem ? { naifId: planet.solarSystem.naifId } : null;
    const geology = deriveSurfaceGeology(recipe, identity) ?? cloudDeckGeology(recipe);
    if (!geology) return;
    const signal = surfaceAbort.signal;
    if (geology.medium === "rock") {
      const anisotropy = Math.min(
        host.profile.anisotropicFiltering,
        host.renderer.capabilities.getMaxAnisotropy(),
      );
      void loadTerrainScans(geology, anisotropy).then((loaded) => {
        if (signal.aborted) loaded?.dispose();
        else if (loaded) {
          scans = loaded;
          surface?.setScans(loaded.ground, loaded.cliff);
        }
      });
    }
    void runTerrainJob(
      {
        kind: "surface",
        input: {
          geology,
          resolution: SURFACE_GRID_RESOLUTION[host.profile.tier],
          sunDirection: siteSun(recipe.seed),
        },
      },
      signal,
    )
      .then((result) => {
        if (result?.kind === "surface") surfaceTerrain = { geology, data: result.data };
      })
      .catch((cause: unknown) => {
        if (!signal.aborted)
          terrainError = new Error("Could not generate the landing terrain", { cause });
      });
  }
  let mode: "orbit" | "surface" = "orbit",
    attached = false,
    elapsed = 0;
  let transitionStart: number | null = null;
  let approachDistance = distance;
  const orbitDirection = new Vector3();
  const walk = new Vector3(),
    direction = new Vector3(),
    mouse = new Vector2();
  const keys = new Set<string>(),
    fingers = new Map<number, Vector2>();
  const touchStart = new Vector2();
  let walkAfter = Infinity;
  let yaw = 0,
    pitch = 0,
    pinch = 0;
  let vehicle: ReturnType<typeof createVehicle> | undefined;
  let view: DriveView = "walk";
  const airborne = recipe.renderer !== "rocky";
  const driver = { x: 0, z: 0, heading: 0, speed: 0, distance: 0 };
  let survey = createSurvey(walk.clone());
  let report = survey.record(walk);
  const held = new Set<string>();
  function changeView(next: DriveView) {
    if (!surface || mode !== "surface" || host.isInXr() || next === view) return;
    if (view === "walk") {
      vehicle ??= createVehicle(airborne);
      surface.root.add(vehicle.root);
      Object.assign(driver, { x: walk.x, z: walk.z, heading: yaw, speed: 0 });
    }
    if (vehicle) vehicle.root.visible = next !== "walk";
    view = next;
    held.clear();
    pitch = next === "walk" ? 0.055 : 0;
    yaw = driver.heading;
    options.onDriveView?.(next);
    look();
  }
  function look() {
    walk.y = surface!.floorAt(walk.x, walk.z) + SURFACE_EYE_HEIGHT;
    surface!.follow(walk.x, walk.z);
    report = survey.record(walk);
    surface!.shadow(view === "walk" ? null : driver);
    if (view !== "walk" && vehicle) {
      const steering =
        Number(keys.has("KeyD") || held.has("KeyD")) - Number(keys.has("KeyA") || held.has("KeyA"));
      vehicle.pose(driver, surface!, steering);
      const chase = view === "chase";
      const angle = driver.heading;
      let tilt = pitch;
      if (chase) {
        const back = 10.5;
        const x = walk.x - back * Math.sin(angle),
          z = walk.z + back * Math.cos(angle);
        const base = vehicle.root.position.y;
        let height = base + 4.45;
        for (let i = 1; !airborne && i <= 8; i++) {
          const fraction = i / 8;
          const ground = surface!.floorAt(
            walk.x + (x - walk.x) * fraction,
            walk.z + (z - walk.z) * fraction,
          );
          height = Math.max(height, base + 1.2 + (ground - base - 0.5) / fraction);
        }
        camera.position.set(x, height, z);
        tilt = -Math.atan2(height - base - 1.15, back) + pitch * 0.4;
      } else {
        vehicle.chassis.localToWorld(camera.position.set(0, 1.42, -0.59));
        tilt += vehicle.chassis.rotation.x;
      }
      direction.set(
        Math.sin(angle) * Math.cos(tilt),
        Math.sin(tilt),
        -Math.cos(angle) * Math.cos(tilt),
      );
      controls.target.copy(camera.position).add(direction);
      camera.lookAt(controls.target);
      return;
    }
    camera.position.copy(walk);
    direction.set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch),
    );
    controls.target.copy(walk).add(direction);
    camera.lookAt(controls.target);
  }
  let previousShadows = false;
  function land() {
    if (!surface) {
      surface = createLandscape(
        recipe,
        fields.surface,
        surfaceTerrain,
        host.profile.tier === "mobile",
        fields.flow,
        planet,
        fields.models.get(planet.solarSystem?.parent?.toLowerCase() ?? ""),
      );
      if (scans) surface.setScans(scans.ground, scans.cliff);
      root.add(surface.root);
    }
    previousShadows = host.renderer.shadowMap.enabled;
    host.renderer.shadowMap.enabled = !!surfaceTerrain && surfaceTerrain.geology.medium === "rock";
    mode = "surface";
    space.visible = false;
    surface.root.visible = true;
    controls.enableRotate = controls.enableZoom = false;
    controls.enableDamping = false;
    controls.minDistance = 0.2;
    controls.maxDistance = 100;
    const landing = surface.landing;
    walk.set(landing.x, 0, landing.z);
    survey = createSurvey(landing);
    report = survey.record(walk);
    yaw = landing.yaw;
    pitch = 0.055;
    look();
    onViewModeChange("surface");
  }
  function orbit() {
    if (vehicle) vehicle.root.visible = false;
    view = "walk";
    held.clear();
    options.onDriveView?.("walk");
    if (mode === "surface") host.renderer.shadowMap.enabled = previousShadows;
    mode = "orbit";
    space.visible = true;
    if (surface) surface.root.visible = false;
    controls.enableRotate = controls.enableZoom = controls.enableDamping = true;
    controls.minDistance = nearDistance;
    controls.maxDistance = distance * 3;
    camera.position.copy(orbitDirection).multiplyScalar(distance);
    controls.target.set(0, 0, 0);
    controls.update();
    keys.clear();
    fingers.clear();
    walkAfter = Infinity;
    pinch = 0;
    onViewModeChange("orbit");
  }
  let pilot: PilotMode = "manual";
  let flightTime = 0;
  let initialRadius = distance;
  const axis = new Vector3(0, 1, 0);
  function setPilot(next: PilotMode) {
    if (pilot === next) return;
    pilot = next;
    flightTime = 0;
    initialRadius = controls.getDistance();
    options.onPilot?.(pilot);
  }
  function manual() {
    if (pilot === "approach" && controls.getDistance() <= descentDistance)
      camera.position.setLength(descentDistance * 1.02);
    setPilot("manual");
  }
  function beginTransition() {
    manual();
    if (transitionStart !== null) return;
    if (mode === "orbit") {
      approachDistance = controls.getDistance();
      orbitDirection.copy(camera.position).sub(controls.target).normalize();
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (mode === "orbit") land();
      else orbit();
      return;
    }
    controls.enableZoom = controls.enableRotate = false;
    transitionStart = performance.now();
    onViewModeChange("transition");
  }
  function wheel(e: WheelEvent) {
    if (host.isInXr() || mode !== "surface") return;
    if (e.deltaY > 0) {
      e.preventDefault();
      beginTransition();
    }
  }
  const typing = (e: KeyboardEvent) =>
    e.target instanceof Element &&
    Boolean(e.target.closest("input,textarea,select,[contenteditable=true]"));
  const press = (e: KeyboardEvent) => {
    if (!typing(e) && mode === "surface" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.code === "KeyV") changeView(view === "walk" ? "chase" : "walk");
      if (e.code === "KeyC" && view !== "walk") changeView(view === "chase" ? "cockpit" : "chase");
    }
    if (!typing(e) && mode === "surface" && !host.isInXr() && /^Key[WASD]$/.test(e.code))
      keys.add(e.code);
  };
  const release = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };
  const blur = () => {
    held.clear();
    driver.speed = 0;
    keys.clear();
    fingers.clear();
    walkAfter = Infinity;
    pinch = 0;
  };
  const down = (e: PointerEvent) => {
    if (mode !== "surface" || host.isInXr()) return;
    mouse.set(e.clientX, e.clientY);
    fingers.set(e.pointerId, new Vector2(e.clientX, e.clientY));
    touchStart.copy(mouse);
    walkAfter =
      e.pointerType === "touch" && fingers.size === 1 ? performance.now() + 340 : Infinity;
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!fingers.has(e.pointerId) || mode !== "surface") return;
    const point = fingers.get(e.pointerId)!.set(e.clientX, e.clientY);
    if (performance.now() < walkAfter && point.distanceToSquared(touchStart) > 64)
      walkAfter = Infinity;
    if (fingers.size === 2) {
      const [a, b] = fingers.values();
      const span = a!.distanceTo(b!);
      if (pinch && span < pinch * 0.85) beginTransition();
      else if (!pinch) pinch = span;
      return;
    }
    if (view === "walk") yaw -= (e.clientX - mouse.x) * 0.004;
    else driver.heading += (e.clientX - mouse.x) * 0.005;
    pitch = Math.max(-1.35, Math.min(1.35, pitch - (e.clientY - mouse.y) * 0.004));
    mouse.set(e.clientX, e.clientY);
    look();
  };
  const up = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    walkAfter = Infinity;
    pinch = 0;
    for (const point of fingers.values()) mouse.copy(point);
  };
  const listeners = new AbortController();
  return {
    root,
    distance,
    nearDistance,
    farDistance: distance * 3,
    seed: recipe.seed,
    skyViewpoint: skyViewpointFrom(planet.observation),
    onFirstFrame() {
      attached = true;
      const events = { signal: listeners.signal };
      canvas.addEventListener("wheel", wheel, { ...events, passive: false });
      canvas.addEventListener("webglcontextrestored", () => surface?.updateShadows(), events);
      canvas.addEventListener("pointerdown", down, events);
      canvas.addEventListener("pointermove", move, events);
      canvas.addEventListener("pointerup", up, events);
      canvas.addEventListener("pointercancel", up, events);
      window.addEventListener("keydown", press, events);
      window.addEventListener("keyup", release, events);
      window.addEventListener("blur", blur, events);
      canvas.addEventListener("pointerdown", manual, events);
      canvas.addEventListener("wheel", manual, events);
      options.onControls?.({
        view: changeView,
        height: (x, z) => surface!.floorAt(x, z),
        readout: () => ({
          speed: driver.speed,
          heading: driver.heading,
          x: walk.x,
          z: walk.z,
          survey: report,
        }),
        input(code, down) {
          if (down) held.add(code);
          else held.delete(code);
        },
        flyby() {
          if (mode === "orbit" && !host.isInXr()) setPilot(pilot === "flyby" ? "manual" : "flyby");
        },
        transfer() {
          if (host.isInXr() || transitionStart !== null) return;
          if (mode === "surface") {
            beginTransition();
            return;
          }
          if (pilot === "approach") {
            manual();
            return;
          }
          if (!neutralSurface && !terrainStarted) prepareTerrain();
          setPilot("approach");
        },
      });
      options.onFirstFrame();
    },
    update(delta, _camera, inputDelta = delta) {
      elapsed += delta;
      globe.update(elapsed, spin);
      if (!attached) return;
      if (host.isInXr()) {
        manual();
        if (mode === "surface" || transitionStart !== null) {
          transitionStart = null;
          orbit();
        }
        return;
      }
      if (transitionStart !== null) {
        const progress =
          (performance.now() - transitionStart) / (SURFACE_TRANSITION_MS * SURFACE_SWAP_AT);
        if (progress < 1) {
          if (mode === "orbit") {
            const radius =
              approachDistance + (nearDistance - approachDistance) * easeAway(progress);
            camera.position.copy(controls.target).addScaledVector(orbitDirection, radius);
          }
          return;
        }
        transitionStart = null;
        if (mode === "orbit") land();
        else orbit();
      }
      if (mode === "orbit") {
        flightTime += inputDelta;
        if (pilot === "flyby") {
          const speed = 0.14 * Math.min(1, flightTime * 1.4);
          camera.position.applyAxisAngle(axis, -speed * inputDelta);
          const radius = distance * (1 + 0.13 * Math.sin(flightTime * 0.28));
          camera.position.setLength(
            controls.getDistance() +
              (radius - controls.getDistance()) * (1 - Math.exp(-inputDelta)),
          );
          camera.lookAt(controls.target);
        }
        if (pilot === "approach") {
          const t = delta === 0 ? 1 : Math.min(1, flightTime / 1.25);
          camera.position.setLength(
            initialRadius + (descentDistance * 0.99 - initialRadius) * t * t * (3 - 2 * t),
          );
        }
        const approach = controls.getDistance();
        if (!neutralSurface && !terrainStarted && approach <= terrainPrepareDistance)
          prepareTerrain();
        if (approach <= descentDistance) {
          if (terrainError) throw terrainError;
          if (neutralSurface || surfaceTerrain) beginTransition();
        }
      }
      if (mode === "surface") {
        surface?.update(delta);
        const forward =
            Number(keys.has("KeyW") || held.has("KeyW") || performance.now() >= walkAfter) -
            Number(keys.has("KeyS") || held.has("KeyS")),
          right =
            Number(keys.has("KeyD") || held.has("KeyD")) -
            Number(keys.has("KeyA") || held.has("KeyA"));
        if (view !== "walk" && surface) {
          drive(driver, surface, forward, right, inputDelta, airborne);
          walk.x = driver.x;
          walk.z = driver.z;
          look();
          return;
        }
        const step = (inputDelta * 4.1) / Math.max(1, Math.hypot(forward, right));
        const nextX = Math.max(
          -SURFACE_WALK_LIMIT,
          Math.min(
            SURFACE_WALK_LIMIT,
            walk.x + step * (Math.sin(yaw) * forward + Math.cos(yaw) * right),
          ),
        );
        const nextZ = Math.max(
          -SURFACE_WALK_LIMIT,
          Math.min(
            SURFACE_WALK_LIMIT,
            walk.z + step * (-Math.cos(yaw) * forward + Math.sin(yaw) * right),
          ),
        );
        if (!surface?.blocks?.(walk.x, walk.z, nextX, nextZ, walk.y)) {
          walk.x = nextX;
          walk.z = nextZ;
        }
        look();
      }
    },
    pick(object) {
      if (object === (mode === "surface" ? surface?.star : sun)) options.onSelectHostStar?.();
    },
    dispose() {
      listeners.abort();
      surfaceAbort.abort();
      if (attached && (mode === "surface" || transitionStart !== null))
        controls.enableRotate = controls.enableZoom = controls.enableDamping = true;
      if (mode === "surface") host.renderer.shadowMap.enabled = previousShadows;
      vehicle?.dispose();
      surface?.dispose();
      scans?.dispose();
      globe.dispose();
      fields.dispose();
      sun.geometry.dispose();
      sun.material.dispose();
      root.removeFromParent();
    },
  };
}
