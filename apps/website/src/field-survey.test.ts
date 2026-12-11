import { expect, test } from "vite-plus/test";
import { createSurvey, MAP_SIZE, reliefMap } from "./field-survey.ts";
test("a survey requires an outward traverse and a return to the actual drop site", () => {
  const survey = createSurvey({ x: 3, z: -7 });
  expect(survey.record({ x: 3, z: -7 }).stage).toBe("outbound");
  expect(survey.record({ x: 43, z: -7 })).toMatchObject({
    stage: "return",
    bearing: 270,
    range: 40,
  });
  expect(survey.record({ x: 3, z: 3 })).toMatchObject({ stage: "return", bearing: 0 });
  expect(survey.record({ x: 3, z: -4 }).stage).toBe("complete");
  expect(survey.record({ x: -67, z: 0 }).stage).toBe("complete");
});
test("the map samples local relief and the route history stays bounded", () => {
  const survey = createSurvey({ x: 0, z: 0 });
  for (let i = 0; i < 2000; i++) survey.record({ x: i % 100, z: 0 });
  expect(survey.record({ x: 99, z: 0 }).trail).toHaveLength(512);
  const relief = reliefMap((x, z) => x * z * 0.04);
  expect(relief).toHaveLength(MAP_SIZE * MAP_SIZE * 4);
  expect(new Set(relief).size).toBeGreaterThan(30);
});
