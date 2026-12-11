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
  type BufferGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { topSpeed, type Course, type DriveState } from "../drive.ts";

export function createVehicle(airborne: boolean) {
  const root = new Group();
  const chassis = new Group();
  root.add(chassis);
  const paint = new MeshStandardMaterial({ color: 0xe1ddd0, roughness: 0.51, metalness: 0.22 });
  const trim = new MeshStandardMaterial({ color: 0xf58b30, roughness: 0.44, metalness: 0.28 });
  const dark = new MeshStandardMaterial({ color: 0x252d37, roughness: 0.68, metalness: 0.38 });
  const rubber = new MeshStandardMaterial({ color: 0x131519, roughness: 0.86 });
  const glass = new MeshStandardMaterial({ color: 0x123345, roughness: 0.16, metalness: 0.35 });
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
  panel(dark, 0, 0.57, 0, 1.58, 0.38, 3.04, 0.12);
  panel(paint, 0, 0.85, 0, 1.8, 0.46, 3.15, 0.15);
  panel(trim, 0, 1.04, 0, 1.82, 0.09, 2.88);
  panel(glass, 0, 1.36, -0.39, 1.58, 0.72, 1.77, 0.26);
  panel(paint, 0, 1.72, -0.32, 1.56, 0.12, 1.48, 0.06);
  panel(dark, 0, 1.19, 1.01, 1.28, 0.32, 0.78, 0.08);
  for (let i = -4; i <= 4; i++) panel(paint, i * 0.13, 1.36, 1.02, 0.045, 0.045, 0.61);
  panel(dark, 0, 0.77, 1.58, 1.36, 0.25, 0.09);
  panel(lamp, 0, 0.8, 1.635, 0.52, 0.035, 0.02);
  panel(dark, -0.57, 1.83, 0.32, 0.064, 0.94, 0.064);
  panel(paint, -0.57, 2.29, 0.32, 0.38, 0.18, 0.2);
  panel(lamp, -0.57, 2.29, 0.21, 0.28, 0.06, 0.04);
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
  const tire = new CylinderGeometry(0.345, 0.345, 0.36, 28);
  const hub = new CylinderGeometry(0.22, 0.22, 0.39, 20);
  const cap = new CylinderGeometry(0.115, 0.115, 0.415, 16);
  resources.add(tread);
  const dummy = new Object3D();
  const instances: InstancedMesh[] = [display];
  for (const side of [-1, 1]) {
    panel(paint, side * 0.79, 1.36, -0.18, 0.055, 0.66, 0.09);
    panel(trim, side * 0.69, 0.84, 1.58, 0.32, 0.2, 0.1);
    panel(red, side * 0.69, 0.84, 1.638, 0.23, 0.08, 0.024);
    panel(lamp, side * 0.64, 0.86, -1.57, 0.33, 0.1, 0.04);
    if (airborne) {
      panel(paint, side * 1.36, 0.75, 0.28, 1.5, 0.16, 1.15).rotation.y = -side * 0.32;
      panel(trim, side * 1.95, 0.91, 0.59, 0.12, 0.48, 0.83).rotation.z = -side * 0.38;
      panel(dark, side * 1.15, 0.64, 0.7, 0.55, 0.55, 1.85, 0.23);
      panel(lamp, side * 1.15, 0.64, 1.62, 0.32, 0.28, 0.06);
      continue;
    }
    for (const z of [-1.12, 0, 1.12]) {
      const x = side * 1.01;
      const wheel = new Group();
      root.add(wheel);
      for (const [geometry, material] of [
        [tire, rubber],
        [hub, dark],
        [cap, trim],
      ] as const)
        part(wheel, geometry, material, 0, 0, 0).rotation.z = Math.PI / 2;
      const grips = new InstancedMesh(tread, dark, 18);
      instances.push(grips);
      for (let i = 0; i < 18; i++) {
        const angle = (i * Math.PI) / 9;
        dummy.position.set(0, 0.341 * Math.cos(angle), 0.341 * Math.sin(angle));
        dummy.rotation.set(angle, 0, i % 2 ? 0.09 : -0.09);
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
