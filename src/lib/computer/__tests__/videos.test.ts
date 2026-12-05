import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  VIDEOS,
  VIDEO_ROOT,
  aspectRatio,
  findVideo,
  formatDuration,
  isPortraitAspect,
  validateVideos,
  type VideoMessage,
} from "../videos";

const good: VideoMessage = {
  id: "first-hello",
  title: "A first hello",
  src: `${VIDEO_ROOT}first-hello/video.mp4`,
  poster: `${VIDEO_ROOT}first-hello/poster.jpg`,
  captions: { src: `${VIDEO_ROOT}first-hello/captions.vtt`, lang: "en", label: "English" },
  aspect: "16:9",
  durationSec: 42,
};

describe("video messages data", () => {
  it("ships with the owner's videos only: no fake placeholders", () => {
    expect(validateVideos(VIDEOS)).toEqual([]);
  });

  it("every listed file exists below public/", () => {
    for (const v of VIDEOS) {
      for (const file of [v.src, v.poster, v.captions?.src]) {
        if (file) expect(existsSync(path.join(process.cwd(), "public", file)), file).toBe(true);
      }
    }
  });

  it("accepts a complete entry and one with only the required fields", () => {
    expect(validateVideos([good])).toEqual([]);
    expect(validateVideos([{ id: "b", title: "B", src: `${VIDEO_ROOT}b/video.mp4`, aspect: "9:16" }])).toEqual([]);
  });

  it("flags bad ids, duplicates and empty titles", () => {
    expect(validateVideos([{ ...good, id: "Bad Id" }]).join()).toMatch(/id must be/);
    expect(validateVideos([good, good]).join()).toMatch(/duplicate/);
    expect(validateVideos([{ ...good, title: "  " }]).join()).toMatch(/title/);
  });

  it("flags files outside the video's folder or of the wrong type", () => {
    expect(validateVideos([{ ...good, src: `${VIDEO_ROOT}other/video.mp4` }]).join()).toMatch(/src must be/);
    expect(validateVideos([{ ...good, src: `${VIDEO_ROOT}first-hello/video.mov` }]).join()).toMatch(/\.mp4/);
    expect(validateVideos([{ ...good, poster: `${VIDEO_ROOT}first-hello/poster.gif` }]).join()).toMatch(/poster/);
    expect(
      validateVideos([{ ...good, captions: { src: `${VIDEO_ROOT}first-hello/c.srt`, lang: "en", label: "English" } }]).join(),
    ).toMatch(/\.vtt/);
    expect(
      validateVideos([{ ...good, captions: { src: `${VIDEO_ROOT}first-hello/c.vtt`, lang: "", label: "English" } }]).join(),
    ).toMatch(/lang/);
  });

  it("flags a non-positive duration and an unknown aspect", () => {
    expect(validateVideos([{ ...good, durationSec: 0 }]).join()).toMatch(/durationSec/);
    expect(validateVideos([{ ...good, aspect: "5:4" as never }]).join()).toMatch(/aspect/);
  });
});

describe("video helpers", () => {
  it("finds a video by id", () => {
    expect(findVideo("first-hello", [good])).toBe(good);
    expect(findVideo("nope", [good])).toBeUndefined();
    expect(findVideo("anything")).toBeUndefined(); // the shipped list is empty
  });

  it("knows the shape of the picture", () => {
    expect(aspectRatio("16:9")).toBeCloseTo(1.778, 3);
    expect(aspectRatio("9:16")).toBeCloseTo(0.5625, 4);
    expect(isPortraitAspect("9:16")).toBe(true);
    expect(isPortraitAspect("16:9")).toBe(false);
    expect(isPortraitAspect("1:1")).toBe(false);
  });

  it("formats a duration, or nothing when it is unknown", () => {
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(599.6)).toBe("10:00");
    expect(formatDuration(undefined)).toBeNull();
    expect(formatDuration(-3)).toBeNull();
    expect(formatDuration(NaN)).toBeNull();
  });
});
