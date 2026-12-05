import { describe, expect, it } from "vitest";
import { resolvePose } from "@/components/scene/cameraPose";
import { celestialDomeCameraView } from "@/lib/celestialDomeFocus";
import { celestialDomeNoteRect, celestialDomePanelInset } from "@/lib/celestialDomeLayout";

describe("celestialDomeLayout", () => {
  it("reserves a modest left gutter on desktop", () => {
    expect(celestialDomePanelInset(1440, 900)).toBeGreaterThanOrEqual(340 + 24);
    expect(celestialDomePanelInset(1440, 900)).toBeLessThanOrEqual(400 + 24);
  });

  it("keeps the desktop note compact on the left", () => {
    const r = celestialDomeNoteRect(1440, 900);
    expect(r.x).toBeLessThanOrEqual(24);
    expect(r.width).toBeGreaterThanOrEqual(340);
    expect(r.width).toBeLessThanOrEqual(400);
    expect(r.height).toBeLessThanOrEqual(900 * 0.65);
    expect(r.x + r.width).toBeLessThan(1440 * 0.45);
  });

  it("uses a bottom sheet on portrait", () => {
    const r = celestialDomeNoteRect(390, 844);
    expect(r.y + r.height).toBeLessThanOrEqual(844 - 8);
    expect(r.height).toBeLessThanOrEqual(844 * 0.65);
  });

  it("shifts the dome right on desktop so it clears the note", () => {
    const pose = resolvePose(celestialDomeCameraView(), 1440, 900, "dome");
    expect(pose.shift.x).toBeLessThan(0);
    const inset = celestialDomePanelInset(1440, 900);
    const note = celestialDomeNoteRect(1440, 900);
    expect(note.x + note.width).toBeLessThan(inset);
  });
});