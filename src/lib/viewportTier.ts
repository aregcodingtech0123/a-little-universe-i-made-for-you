/** Phone portrait tier (Phase 3). Keep in sync with Overlay `max-width: 767px` rules. */
export const PHONE_PORTRAIT_MAX_WIDTH = 767;

/** Narrow portrait phones: Phase 3 mobile camera and layout apply here only. */
export function isPhonePortrait(width: number, height: number): boolean {
  return height >= width && width <= PHONE_PORTRAIT_MAX_WIDTH;
}

/** Desktop-class layout: frozen legacy `resolvePose` / overlay behavior. */
export function isDesktopLayout(width: number, height: number): boolean {
  return width >= 1024 || width > height;
}

/** Tablet portrait: legacy only; width 768–1023 inclusive. */
export function isTabletPortrait(width: number, height: number): boolean {
  return height >= width && width >= 768 && width <= 1023;
}

/** Phase 3 optimization matrix (phone portrait). */
export const PHASE3_PHONE_PORTRAIT_VIEWPORTS: ReadonlyArray<readonly [number, number]> = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [393, 852],
  [412, 915],
  [430, 932],
];

/** Regression harness: must match pre–Phase 3 camera snapshots after Task 1+. */
export const PHASE3_FROZEN_DESKTOP: ReadonlyArray<readonly [number, number]> = [
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
];

export const PHASE3_FROZEN_TABLET_PORTRAIT: ReadonlyArray<readonly [number, number]> = [[768, 1024]];

export const PHASE3_FROZEN_LANDSCAPE_PHONE: ReadonlyArray<readonly [number, number]> = [[844, 390]];

/**
 * Phone home `fitHeight_phone` selection (Task 4.1.2): (1) maximize count of zoomed viewports,
 * (2) prefer larger fitHeight (less aggressive crop), (3) tie-break max min relativeGain among zoomed.
 */
export type Phase3FitHeightSelectionRules = {
  readonly maximizeZoomedViewportCount: true;
  readonly thenPreferLargerFitHeight: true;
  readonly thenMaximizeMinRelativeGain: true;
  readonly reportAllViewports: true;
};