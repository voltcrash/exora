import { expect, test } from "vite-plus/test";
import { createVehicle } from "./vehicle.ts";

test.each([false, true])(
  "dashboard tracks forward and reverse motion (airborne %s)",
  (airborne) => {
    const vehicle = createVehicle(airborne);
    const course = { floorAt: () => 0, blocks: () => false };
    const speedBar = vehicle.chassis.getObjectByName("Speed");
    const reverse = vehicle.chassis.getObjectByName("Reverse");
    function update(speed: number) {
      vehicle.pose({ x: 0, z: 0, distance: 0, heading: 0, speed }, course, 0);
    }
    update(airborne ? 6 : 3.9);
    expect(speedBar).toMatchObject({ count: 11 });
    expect(reverse?.visible).toBe(false);
    update(-3.4);
    expect(speedBar).toMatchObject({ count: 21 });
    expect(reverse?.visible).toBe(true);
    update(0);
    expect(speedBar).toMatchObject({ count: 1 });
    expect(reverse?.visible).toBe(false);
    vehicle.dispose();
  },
);

test.each([true, false])("craft geometry matches the drive mode (airborne %s)", (airborne) => {
  const vehicle = createVehicle(airborne);
  const count = (name: string) => vehicle.root.getObjectsByProperty("name", name).length;
  expect(count("Wheel")).toBe(airborne ? 0 : 6);
  expect(count("Wing")).toBe(airborne ? 2 : 0);
  expect(count(airborne ? "Skimmer" : "Crawler")).toBe(1);
  vehicle.dispose();
});
