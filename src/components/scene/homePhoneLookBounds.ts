import type { AsymmetricLookBounds } from "./homePhoneLookValidity";

/**
 * Task 4.1.2.2 — safe yaw/pitch from offline geometry + viewport frustum search
 * (`computeSafeLookBounds`). Regenerate when home pose, room shell, or UI insets change.
 */
export const PHONE_HOME_SAFE_LOOK_BOUNDS: Readonly<Record<string, AsymmetricLookBounds>> = {
  "320x568": {
    yawMax: 0.5163690490948151,
    yawMin: -0.5562525495798418,
    pitchMax: 0.27188281249999974,
    pitchMin: -0.23282031249999974,
  },
  "360x640": {
    yawMax: 0.49434962545824607,
    yawMin: -0.5342331259432725,
    pitchMax: 0.22996484374999976,
    pitchMin: -0.19822656249999981,
  },
  "375x667": {
    yawMax: 0.5038253564886449,
    yawMin: -0.5437088569736717,
    pitchMax: 0.25458593749999975,
    pitchMin: -0.21796484374999975,
  },
  "390x844": {
    yawMax: 0.6337671278833794,
    yawMin: -0.673650628368406,
    pitchMax: 0.3896914062499997,
    pitchMin: -0.3213320312499997,
  },
  "393x852": {
    yawMax: 0.6368350894591506,
    yawMin: -0.6767185899441771,
    pitchMax: 0.3970156249999997,
    pitchMin: -0.3262148437499997,
  },
  "412x915": {
    yawMax: 0.6707185899441771,
    yawMin: -0.7106020904292037,
    pitchMax: 0.4447265624999997,
    pitchMin: -0.3617187499999997,
  },
  "430x932": {
    yawMax: 0.6707185899441771,
    yawMin: -0.7106020904292037,
    pitchMax: 0.4593749999999997,
    pitchMin: -0.3714843749999997,
  },
};

const FALLBACK_SAFE_LOOK: AsymmetricLookBounds = {
  yawMin: -0.42,
  yawMax: 0.42,
  pitchMin: -0.28,
  pitchMax: 0.32,
};

export function getPhoneHomeSafeLookBounds(width: number, height: number): AsymmetricLookBounds {
  const key = `${Math.round(width)}x${Math.round(height)}`;
  return PHONE_HOME_SAFE_LOOK_BOUNDS[key] ?? FALLBACK_SAFE_LOOK;
}