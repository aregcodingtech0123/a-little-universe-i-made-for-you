import { describe, expect, it } from "vitest";
import { besidePage, pageRect } from "@/lib/corverde/anchors";
import { envelopeRect, noteRect } from "../drawerLayout";
import {
  isPhonePortrait,
  isTabletPortrait,
  PHASE3_FROZEN_DESKTOP,
  PHASE3_FROZEN_LANDSCAPE_PHONE,
  PHASE3_FROZEN_TABLET_PORTRAIT,
  PHASE3_PHONE_PORTRAIT_VIEWPORTS,
} from "../viewportTier";

/** Mirrors current `drawerLayout.ts` — regression anchor only; must match implementations. */
const BUTTON_ROOM = 96;
const NOTE_BOTTOM_MARGIN = 24;
const ENVELOPE_ASPECT = 1.5;
const NOTE_COMPACT_HEIGHT = 420;

const OTHER_REGRESSION: ReadonlyArray<readonly [number, number]> = [
  ...PHASE3_FROZEN_TABLET_PORTRAIT,
  ...PHASE3_FROZEN_LANDSCAPE_PHONE,
];

type Rect = { x: number; y: number; width: number; height: number };

function legacyEnvelopeRect(width: number, height: number): Rect {
  const portrait = height >= width;
  const top = portrait ? 124 : 24;
  const free = Math.max(120, height - top - BUTTON_ROOM);
  let w = portrait ? Math.min(380, width - 56) : Math.min(440, width * 0.42);
  let h = w / ENVELOPE_ASPECT;
  if (h > free) {
    h = free;
    w = h * ENVELOPE_ASPECT;
  }
  return { x: (width - w) / 2, y: top + (free - h) / 2, width: w, height: h };
}

function legacyNoteRect(width: number, height: number): Rect {
  const portrait = height >= width;
  const top = portrait ? 124 : 24;
  const free = height - top - NOTE_BOTTOM_MARGIN;
  const maxW = Math.min(380, width - 48);
  const h = Math.min(free, maxW * 1.32, 540);
  const w = Math.min(maxW, Math.max(h * 0.9, 260));
  return { x: (width - w) / 2, y: top + (free - h) / 2, width: w, height: h };
}

function assertFiniteRect(rect: Rect) {
  for (const key of ["x", "y", "width", "height"] as const) {
    expect(Number.isFinite(rect[key])).toBe(true);
    expect(Number.isNaN(rect[key])).toBe(false);
  }
}

function assertWithinViewport(rect: Rect, width: number, height: number) {
  assertFiniteRect(rect);
  expect(rect.width).toBeGreaterThan(0);
  expect(rect.height).toBeGreaterThan(0);
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.y).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1e-9);
  expect(rect.y + rect.height).toBeLessThanOrEqual(height + 1e-9);
}

/** Vertical band used by `envelopeRect` (legacy reserves BUTTON_ROOM below the band). */
function envelopeBand(height: number, portrait: boolean) {
  const top = portrait ? 124 : 24;
  const free = Math.max(120, height - top - BUTTON_ROOM);
  return { top, free, footReserve: BUTTON_ROOM };
}

/** Vertical band used by `noteRect` (24px margin below the band). */
function noteBand(height: number, portrait: boolean) {
  const top = portrait ? 124 : 24;
  const free = height - top - NOTE_BOTTOM_MARGIN;
  return { top, free, footMargin: NOTE_BOTTOM_MARGIN };
}

describe("envelopeRect layout contract", () => {
  describe("seven phone portrait viewports (legacy formula)", () => {
    it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("matches legacy implementation %ix%i", (width, height) => {
      expect(isPhonePortrait(width, height)).toBe(true);
      const rect = envelopeRect(width, height);
      expect(rect).toEqual(legacyEnvelopeRect(width, height));
      assertWithinViewport(rect, width, height);
    });

    it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("centred horizontally with 3:2 aspect when not height-clamped %ix%i", (width, height) => {
      const rect = envelopeRect(width, height);
      expect(rect.x).toBeCloseTo((width - rect.width) / 2, 8);
      const portrait = true;
      const { top, free } = envelopeBand(height, portrait);
      const maxW = Math.min(380, width - 56);
      const naturalH = maxW / ENVELOPE_ASPECT;
      if (naturalH <= free + 1e-9) {
        expect(rect.height / rect.width).toBeCloseTo(1 / ENVELOPE_ASPECT, 8);
        expect(rect.width).toBeCloseTo(maxW, 8);
      } else {
        expect(rect.height).toBeCloseTo(free, 8);
        expect(rect.width).toBeCloseTo(free * ENVELOPE_ASPECT, 8);
      }
      expect(rect.y).toBeCloseTo(top + (free - rect.height) / 2, 8);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height - BUTTON_ROOM + 1e-9);
    });

    it("portrait widths grow with viewport width until 380px cap", () => {
      const widths = PHASE3_PHONE_PORTRAIT_VIEWPORTS.map(([w]) => envelopeRect(w, 844).width);
      for (let i = 1; i < widths.length; i++) {
        expect(widths[i]).toBeGreaterThanOrEqual(widths[i - 1]);
      }
      expect(envelopeRect(430, 932).width).toBeLessThanOrEqual(380);
    });
  });

  describe("non-phone regression viewports", () => {
    it.each([...OTHER_REGRESSION, ...PHASE3_FROZEN_DESKTOP])("matches legacy formula %ix%i", (width, height) => {
      expect(isPhonePortrait(width, height)).toBe(false);
      const rect = envelopeRect(width, height);
      expect(rect).toEqual(legacyEnvelopeRect(width, height));
      assertWithinViewport(rect, width, height);
    });

    it("tablet portrait uses 124px top band", () => {
      expect(isTabletPortrait(768, 1024)).toBe(true);
      const rect = envelopeRect(768, 1024);
      expect(rect.y).toBeGreaterThanOrEqual(124);
    });

    it("landscape uses 24px top", () => {
      const rect = envelopeRect(844, 390);
      expect(rect.y).toBeGreaterThanOrEqual(24);
      expect(rect.y + rect.height).toBeLessThanOrEqual(390 - BUTTON_ROOM + 1e-9);
    });
  });

  describe("reference regression values (current implementation)", () => {
    it("320×568", () => {
      expect(envelopeRect(320, 568)).toEqual({ x: 28, y: 210, width: 264, height: 176 });
    });

    it("768×1024", () => {
      const rect = envelopeRect(768, 1024);
      expect(rect.x).toBe(194);
      expect(rect.y).toBeCloseTo(399.3333333333333, 5);
      expect(rect.width).toBe(380);
      expect(rect.height).toBeCloseTo(253.33333333333334, 5);
    });

    it("1920×1080", () => {
      const rect = envelopeRect(1920, 1080);
      expect(rect).toEqual({
        x: 740,
        y: 357.33333333333337,
        width: 440,
        height: 293.3333333333333,
      });
    });
  });
});

describe("noteRect layout contract", () => {
  describe("seven phone portrait viewports (legacy formula)", () => {
    it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("matches legacy implementation %ix%i", (width, height) => {
      expect(isPhonePortrait(width, height)).toBe(true);
      const rect = noteRect(width, height);
      expect(rect).toEqual(legacyNoteRect(width, height));
      assertWithinViewport(rect, width, height);
    });

    it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("vertical centre in note band %ix%i", (width, height) => {
      const rect = noteRect(width, height);
      const { top, free } = noteBand(height, true);
      expect(rect.y).toBeCloseTo(top + (free - rect.height) / 2, 8);
      expect(rect.height).toBeLessThanOrEqual(free + 1e-9);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height - NOTE_BOTTOM_MARGIN + 1e-9);
      expect(rect.x).toBeCloseTo((width - rect.width) / 2, 8);
    });

    it("DrawerNote data-compact threshold at 320×568", () => {
      const rect = noteRect(320, 568);
      expect(rect.height).toBeCloseTo(359.04, 5);
      expect(rect.height < NOTE_COMPACT_HEIGHT).toBe(true);
    });

    it("DrawerNote data-compact off at 375×667", () => {
      const rect = noteRect(375, 667);
      expect(rect.height).toBeGreaterThan(NOTE_COMPACT_HEIGHT);
      expect(rect.height < NOTE_COMPACT_HEIGHT).toBe(false);
    });

    it("360×640 remains compact (boundary)", () => {
      const rect = noteRect(360, 640);
      expect(rect.height).toBeLessThan(NOTE_COMPACT_HEIGHT);
    });
  });

  describe("non-phone regression viewports", () => {
    it.each([...OTHER_REGRESSION, ...PHASE3_FROZEN_DESKTOP])("matches legacy formula %ix%i", (width, height) => {
      expect(isPhonePortrait(width, height)).toBe(false);
      const rect = noteRect(width, height);
      expect(rect).toEqual(legacyNoteRect(width, height));
      assertWithinViewport(rect, width, height);
    });

    it("landscape 844×390 fills band height", () => {
      const rect = noteRect(844, 390);
      const free = 390 - 24 - NOTE_BOTTOM_MARGIN;
      expect(rect.height).toBeCloseTo(free, 5);
      expect(rect.y).toBe(24);
    });
  });

  describe("reference regression values (current implementation)", () => {
    it("320×568", () => {
      const rect = noteRect(320, 568);
      expect(rect.x).toBe(24);
      expect(rect.y).toBeCloseTo(154.48, 5);
      expect(rect.width).toBe(272);
      expect(rect.height).toBeCloseTo(359.04, 5);
    });

    it("390×844", () => {
      const rect = noteRect(390, 844);
      expect(rect.x).toBe(24);
      expect(rect.y).toBeCloseTo(246.28, 5);
      expect(rect.width).toBe(342);
      expect(rect.height).toBeCloseTo(451.44, 5);
    });

    it("768×1024", () => {
      const rect = noteRect(768, 1024);
      expect(rect.x).toBe(194);
      expect(rect.y).toBeCloseTo(311.2, 5);
      expect(rect.width).toBe(380);
      expect(rect.height).toBeCloseTo(501.6, 5);
    });

    it("1920×1080", () => {
      const rect = noteRect(1920, 1080);
      expect(rect).toEqual({
        x: 770,
        y: 289.2,
        width: 380,
        height: 501.6,
      });
    });
  });

  describe("width formula consistency", () => {
    it("w is min(maxW, max(h×0.9, 260))", () => {
      for (const [width, height] of [...PHASE3_PHONE_PORTRAIT_VIEWPORTS, ...PHASE3_FROZEN_DESKTOP]) {
        const rect = noteRect(width, height);
        const maxW = Math.min(380, width - 48);
        const h = rect.height;
        const expectedW = Math.min(maxW, Math.max(h * 0.9, 260));
        expect(rect.width).toBeCloseTo(expectedW, 8);
      }
    });
  });
});

describe("drawer layout: cross-viewport consistency", () => {
  it.each(PHASE3_PHONE_PORTRAIT_VIEWPORTS)("envelope and note rects stay finite %ix%i", (width, height) => {
    assertFiniteRect(envelopeRect(width, height));
    assertFiniteRect(noteRect(width, height));
  });

  it("note band is taller than envelope band on portrait (no 96px pill reserve on note)", () => {
    for (const [width, height] of PHASE3_PHONE_PORTRAIT_VIEWPORTS) {
      const env = envelopeBand(height, true);
      const note = noteBand(height, true);
      expect(note.free).toBeGreaterThan(env.free);
    }
  });
});

/**
 * Documented layout quirk (not a test failure): legacy `envelopeRect` only reserves 96px below
 * the envelope band for the SealPill, not the full phone nav stack. At 320×568 the envelope
 * bottom is y+h=386 while the viewport is 568px — the remaining 182px must host pill + nav,
 * which is tight versus Photo Wall's explicit bottom reserve (Task 4.6 future work).
 */
describe("documented envelope foot reserve (baseline observation)", () => {
  it("320×568 envelope leaves 182px below card to viewport foot", () => {
    const rect = envelopeRect(320, 568);
    const below = 568 - (rect.y + rect.height);
    expect(below).toBe(182);
    expect(below).toBeLessThan(BUTTON_ROOM + 120);
  });
});

describe("Corverde pageRect / besidePage (drawer pages)", () => {
  const DRAWER_PAGES = ["envelope", "note"] as const;
  const GAPS: Record<(typeof DRAWER_PAGES)[number], number> = { envelope: 16, note: 44 };

  it.each(DRAWER_PAGES)("pageRect(%s) matches drawerLayout functions", (page) => {
    const all = [...PHASE3_PHONE_PORTRAIT_VIEWPORTS, ...OTHER_REGRESSION, ...PHASE3_FROZEN_DESKTOP] as const;
    for (const [w, h] of all) {
      const fromLayout = page === "envelope" ? envelopeRect(w, h) : noteRect(w, h);
      expect(pageRect(page, w, h)).toEqual(fromLayout);
    }
  });

  it.each(DRAWER_PAGES)("besidePage(%s) returns in-bounds spot or null", (page) => {
    const all = [...PHASE3_PHONE_PORTRAIT_VIEWPORTS, ...OTHER_REGRESSION, ...PHASE3_FROZEN_DESKTOP] as const;
    const gap = GAPS[page];
    for (const [w, h] of all) {
      const spot = besidePage(page, w, h, gap);
      if (!spot) continue;
      const half = spot.size / 2;
      expect(spot.x - half).toBeGreaterThanOrEqual(0);
      expect(spot.x + half).toBeLessThanOrEqual(w);
      expect(spot.y - half).toBeGreaterThanOrEqual(0);
      expect(spot.y + half).toBeLessThanOrEqual(h);
    }
  });

  it("uses drawer.envelope gap 16 and drawer.note gap 44 from anchors SPOTS", () => {
    expect(besidePage("envelope", 1920, 1080, 16)).not.toBeNull();
    expect(besidePage("note", 1920, 1080, 44)).not.toBeNull();
  });

  it("may return null on narrow phone when no beside-room (fallback allowed)", () => {
    const spot = besidePage("note", 320, 568, GAPS.note);
    if (spot === null) return;
    assertFiniteRect({ x: spot.x, y: spot.y, width: spot.size, height: spot.size });
  });
});