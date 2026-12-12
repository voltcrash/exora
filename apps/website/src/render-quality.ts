export type RenderQualityTier = "desktop" | "mobile";

export interface RenderQualityProfile {
  anisotropicFiltering: number;
  fbmOctaves: number;
  hardwareScalingLevel: number;
  maxRenderScale: number;
  maxHardwareScalingLevel: number;
  maxGiantStorms: number;
  planetIcoSubdivisions: number;
  planetSegments: number;
  ringTessellation: number;
  secondaryCloudDetail: boolean;
  starCount: number;
  systemBodySegments: number;
  systemOrbitSegments: number;
  surfaceMicrodetail: boolean;
  surfaceColorDetail: boolean;
  tier: RenderQualityTier;
  xrFramebufferScaleFactor: number;
}

export interface DeviceCapabilities {
  deviceMemory?: number;
  hardwareConcurrency?: number;
  pixelRatio: number;
  userAgent: string;
}

const roundScale = (value: number): number => Math.round(value * 20) / 20;

const scalingLevelForDisplay = (pixelRatio: number, maxRenderScale: number): number => {
  const ratio = Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1;
  return roundScale(1 / Math.min(ratio, maxRenderScale));
};

export const deriveRenderQuality = ({
  deviceMemory,
  hardwareConcurrency,
  pixelRatio,
  userAgent,
}: DeviceCapabilities): RenderQualityProfile => {
  const isConstrainedMobile =
    /Android|Mobile/i.test(userAgent) ||
    (deviceMemory !== undefined && deviceMemory <= 4) ||
    (hardwareConcurrency !== undefined && hardwareConcurrency <= 4);

  if (isConstrainedMobile) {
    return {
      tier: "mobile",
      starCount: 1_000,
      planetSegments: 80,
      planetIcoSubdivisions: 12,
      ringTessellation: 80,
      systemBodySegments: 14,
      systemOrbitSegments: 96,
      fbmOctaves: 4,
      maxGiantStorms: 3,
      anisotropicFiltering: 8,
      surfaceColorDetail: true,
      surfaceMicrodetail: false,
      secondaryCloudDetail: true,
      maxRenderScale: 1.5,
      hardwareScalingLevel: scalingLevelForDisplay(pixelRatio, 1.5),
      maxHardwareScalingLevel: 1.8,
      xrFramebufferScaleFactor: 0.88,
    };
  }

  return {
    tier: "desktop",
    starCount: 2_400,
    planetSegments: 240,
    planetIcoSubdivisions: 18,
    ringTessellation: 128,
    systemBodySegments: 24,
    systemOrbitSegments: 160,
    fbmOctaves: 5,
    maxGiantStorms: 3,
    anisotropicFiltering: 16,
    surfaceColorDetail: true,
    surfaceMicrodetail: true,
    secondaryCloudDetail: true,
    maxRenderScale: 1.67,
    hardwareScalingLevel: scalingLevelForDisplay(pixelRatio, 1.67),
    maxHardwareScalingLevel: 1.65,
    xrFramebufferScaleFactor: 1,
  };
};

export const adaptHardwareScaling = (
  currentLevel: number,
  fps: number,
  profile: RenderQualityProfile,
  isInXr: boolean,
): number => {
  if (isInXr) return currentLevel;

  if (fps < 48) {
    return roundScale(Math.min(profile.maxHardwareScalingLevel, currentLevel + 0.15));
  }

  if (fps > 58 && currentLevel > profile.hardwareScalingLevel) {
    return roundScale(Math.max(profile.hardwareScalingLevel, currentLevel - 0.1));
  }

  return currentLevel;
};

export const shaderDefines = (profile: RenderQualityProfile): string[] => [
  `#define FBM_OCTAVES ${profile.fbmOctaves}`,
  `#define MAX_GIANT_STORMS ${profile.maxGiantStorms}`,
  ...(profile.surfaceColorDetail ? ["#define SURFACE_COLOR_DETAIL"] : []),
  ...(profile.surfaceMicrodetail ? ["#define SURFACE_MICRODETAIL"] : []),
  ...(profile.secondaryCloudDetail ? ["#define CLOUD_DETAIL"] : []),
];

export function browserRenderQuality() {
  return deriveRenderQuality({
    userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency,
    pixelRatio: globalThis.devicePixelRatio,
    ...("deviceMemory" in navigator && typeof navigator.deviceMemory === "number"
      ? { deviceMemory: navigator.deviceMemory }
      : {}),
  });
}
