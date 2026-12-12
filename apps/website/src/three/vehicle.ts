import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  Object3D,
  Vector3,
  type Material,
  BufferGeometry,
  Float32BufferAttribute,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { topSpeed, type Course, type DriveState } from "../drive.ts";

type Section = [z: number, center: number, width: number, height: number];

function hull(sections: Section[]) {
  const geometry = new BufferGeometry();
  const positions: number[] = [],
    indices: number[] = [];
  const profile = [
    [-0.66, -1],
    [0.66, -1],
    [1, -0.4],
    [1, 0.36],
    [0.58, 1],
    [-0.58, 1],
    [-1, 0.36],
    [-1, -0.4],
  ] as const;
  for (const [j, [z, y, width, height]] of sections.entries()) {
    for (const [i, [u, v]] of profile.entries()) {
      positions.push(u * width, y + v * height, z);
      if (j) {
        const a = (j - 1) * 8 + i,
          b = (j - 1) * 8 + ((i + 1) % 8);
        indices.push(a, b, b + 8, a, b + 8, a + 8);
      }
    }
  }
  const last = 8 * (sections.length - 1);
  for (let i = 1; i < 7; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1);
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createVehicle(airborne: boolean) {
  const root = new Group();
  const chassis = new Group();
  root.add(chassis);
  const paint = new MeshStandardMaterial({ color: 0xe9edf0, roughness: 0.51, metalness: 0.22 });
  const trim = new MeshStandardMaterial({ color: 0xff6032, roughness: 0.44, metalness: 0.28 });
  const dark = new MeshStandardMaterial({ color: 0x252d37, roughness: 0.68, metalness: 0.38 });
  const rubber = new MeshStandardMaterial({ color: 0x131519, roughness: 0.86 });
  const glass = new MeshStandardMaterial({ color: 0x155369, roughness: 0.16, metalness: 0.35 });
  const lamp = new MeshBasicMaterial({ color: 0x94efff });
  const red = new MeshBasicMaterial({ color: 0xff4525 });
  const resources = new Set<Material | BufferGeometry>([
    paint,
    trim,
    dark,
    rubber,
    glass,
    lamp,
    red,
  ]);
  function part(
    parent: Group,
    shape: BufferGeometry,
    material: Material,
    x: number,
    y: number,
    z: number,
  ) {
    resources.add(shape);
    const mesh = new Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function panel(
    material: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.035,
  ) {
    return part(chassis, new RoundedBoxGeometry(w, h, d, 1, r), material, x, y, z);
  }
  const shell = part(
    chassis,
    hull(
      airborne
        ? [
            [-2.54, 0.83, 0.08, 0.06],
            [-1.24, 0.85, 0.66, 0.24],
            [0.2, 0.82, 0.82, 0.39],
            [1.62, 0.9, 0.42, 0.19],
            [2.02, 1.05, 0.12, 0.07],
          ]
        : [
            [-1.74, 0.82, 0.62, 0.15],
            [-1.22, 0.79, 0.88, 0.36],
            [0.87, 0.77, 0.89, 0.37],
            [1.63, 0.86, 0.76, 0.21],
          ],
    ),
    paint,
    0,
    0,
    0,
  );
  shell.name = airborne ? "Skimmer" : "Crawler";
  part(
    chassis,
    hull([
      [-1.45, 1.06, 0.46, 0.05],
      [-0.77, 1.33, 0.71, 0.42],
      [0.08, 1.36, 0.69, 0.44],
      [airborne ? 1.24 : 0.61, 1.11, 0.54, 0.08],
    ]),
    glass,
    0,
    0,
    0,
  );
  panel(trim, 0, 1.78, -0.29, 0.84, 0.055, 0.8);
  if (!airborne) {
    panel(dark, 0, 0.56, 0, 1.36, 0.37, 2.97, 0.15);
    panel(dark, 0, 1.18, 1.04, 1.32, 0.29, 0.86, 0.1);
    for (let i = -3; i <= 3; i++) panel(paint, i * 0.16, 1.34, 1.04, 0.062, 0.045, 0.68);
    panel(trim, 0, 0.84, 1.61, 1.41, 0.14, 0.12);
    panel(dark, 0, 1.67, 0.81, 0.088, 0.87, 0.085);
    panel(paint, 0, 2.1, 0.81, 0.55, 0.21, 0.24, 0.07);
    for (const sign of [-1, 1])
      part(
        chassis,
        new CylinderGeometry(0.072, 0.072, 0.05, 16),
        lamp,
        sign * 0.15,
        2.1,
        0.68,
      ).rotation.x = Math.PI / 2;
  }
  panel(dark, 0, 1.105, -1.09, 1.44, 0.17, 0.31);
  panel(dark, 0, 1.215, -1.165, 0.39, 0.078, 0.085, 0.016);
  const display = new InstancedMesh(new BoxGeometry(0.012, 0.024, 0.006), lamp, 21);
  const marker = new Object3D();
  for (let i = 0; i < 21; i++) {
    marker.position.set((i - 10) * 0.016, 1.226, -1.121);
    marker.scale.y = i % 5 === 0 ? 1 : 0.65;
    marker.updateMatrix();
    display.setMatrixAt(i, marker.matrix);
  }
  display.name = "Speed";
  display.count = 1;
  chassis.add(display);
  resources.add(display.geometry);
  const reverse = panel(red, 0, 1.204, -1.121, 0.12, 0.006, 0.004);
  reverse.name = "Reverse";
  reverse.visible = false;
  for (const side of [-1, 1]) {
    panel(dark, side * 0.54, 1.37, -1.2, 0.047, 0.64, 0.06).rotation.x = 0.32;
    panel(trim, side * 0.36, 1.185, -0.95, 0.09, 0.018, 0.025);
  }
  const wheels: { wheel: Group; x: number; z: number; arm: Mesh }[] = [];
  const tread = new BoxGeometry(0.4, 0.055, 0.082);
  const tire = new CylinderGeometry(0.338, 0.338, 0.34, 36);
  const hub = new CylinderGeometry(0.242, 0.242, 0.365, 24);
  const cap = new CylinderGeometry(0.093, 0.093, 0.42, 8);
  for (const geometry of [tread, tire, hub, cap]) resources.add(geometry);
  const dummy = new Object3D();
  const instances: InstancedMesh[] = [display];
  for (const side of [-1, 1]) {
    if (airborne) {
      const foil = part(
        chassis,
        hull([
          [-1.12, 0.8, 0.15, 0.045],
          [0.26, 0.82, 0.77, 0.14],
          [0.9, 0.88, 0.98, 0.08],
          [1.14, 0.9, 0.48, 0.036],
        ]),
        paint,
        side * 1.27,
        0,
        0.13,
      );
      foil.rotation.y = side * 0.55;
      foil.name = "Wing";
      panel(trim, side * 2.42, 1.04, 0.69, 0.09, 0.51, 0.66).rotation.z = -side * 0.42;
      const duct = part(
        chassis,
        new CylinderGeometry(0.28, 0.33, 1.73, 24),
        dark,
        side * 0.86,
        0.8,
        0.66,
      );
      duct.rotation.x = Math.PI / 2;
      part(chassis, new TorusGeometry(0.235, 0.047, 8, 32), lamp, side * 0.86, 0.8, 1.538);
      part(chassis, new TorusGeometry(0.315, 0.045, 8, 32), trim, side * 0.86, 0.8, -0.2);
      continue;
    }
    panel(trim, side * 0.86, 0.93, -0.06, 0.09, 0.16, 2.58);
    panel(red, side * 0.57, 0.87, 1.68, 0.22, 0.07, 0.026);
    panel(lamp, side * 0.46, 0.84, -1.74, 0.26, 0.093, 0.036);
    panel(dark, side * 0.73, 1.21, -0.3, 0.055, 0.43, 0.085);
    for (const z of [-1.12, 0, 1.12]) {
      const x = side * 1.01;
      const wheel = new Group();
      wheel.name = "Wheel";
      root.add(wheel);
      for (const [geometry, material] of [
        [tire, rubber],
        [hub, dark],
        [cap, trim],
      ] as const)
        part(wheel, geometry, material, 0, 0, 0).rotation.z = Math.PI / 2;
      part(wheel, new TorusGeometry(0.194, 0.025, 6, 24), paint, side * 0.184, 0, 0).rotation.y =
        Math.PI / 2;
      const grips = new InstancedMesh(tread, dark, 18);
      instances.push(grips);
      for (let i = 0; i < 18; i++) {
        const angle = (i * Math.PI) / 9;
        dummy.position.set(0, 0.341 * Math.cos(angle), 0.341 * Math.sin(angle));
        dummy.rotation.set(angle, 0, i % 2 ? 0.18 : -0.18);
        dummy.updateMatrix();
        grips.setMatrixAt(i, dummy.matrix);
      }
      wheel.add(grips);
      const arm = part(root, new BoxGeometry(0.15, 0.15, 1), trim, 0, 0, 0);
      wheels.push({ wheel, x, z, arm });
    }
  }
  const anchor = new Vector3();
  const point = new Vector3();
  function pose(state: DriveState, course: Course, steer: number) {
    const { x, z, heading, distance } = state;
    const fraction = Math.abs(state.speed) / topSpeed(airborne, state.speed < 0);
    display.count = 1 + Math.round(Math.min(1, fraction) * 20);
    reverse.visible = state.speed < -0.01;
    const c = Math.cos(heading),
      s = Math.sin(heading);
    root.position.set(x, course.floorAt(x, z), z);
    root.rotation.y = -heading;
    let front = 0,
      rear = 0,
      tilt = 0,
      mean = 0;
    for (const contact of wheels) {
      const h =
        course.floorAt(x + contact.x * c - contact.z * s, z + contact.x * s + contact.z * c) -
        root.position.y;
      contact.wheel.position.set(contact.x, h + 0.37, contact.z);
      contact.wheel.rotation.set(-distance / 0.37, contact.z < 0 ? -steer * 0.34 : 0, 0, "YXZ");
      if (contact.z < 0) front += h / 2;
      if (contact.z > 0) rear += h / 2;
      tilt += (h * Math.sign(contact.x)) / 6;
      mean += h / 6;
    }
    chassis.position.y = mean;
    chassis.rotation.set(
      Math.atan2(front - rear, 2.24),
      0,
      airborne ? -steer * 0.15 : Math.atan(tilt / 1.01),
    );
    for (const { arm, wheel, x: wx, z: wz } of wheels) {
      anchor
        .set(wx * 0.66, 0.76, wz * 0.76)
        .applyQuaternion(chassis.quaternion)
        .add(chassis.position);
      point.subVectors(wheel.position, anchor);
      arm.position.copy(anchor).addScaledVector(point, 0.5);
      arm.scale.z = point.length();
      arm.quaternion.setFromUnitVectors(anchor.set(0, 0, 1), point.normalize());
    }
  }
  return {
    root,
    chassis,
    pose,
    dispose() {
      root.removeFromParent();
      for (const batch of instances) batch.dispose();
      for (const resource of resources) resource.dispose();
    },
  };
}
