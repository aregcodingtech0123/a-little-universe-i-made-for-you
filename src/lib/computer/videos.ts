/**
 * Video messages: plain data, edited by hand. The visitor only watches; nothing is uploaded and
 * there is no database. To add one, put the files in `public/computer/videos/<id>/` and add an
 * entry to `VIDEOS` (see `public/computer/README.md`).
 *
 * Everything in `public/` is reachable by anyone who knows the URL: do not treat it as private.
 */
export type VideoId = string;
export type VideoAspect = "16:9" | "9:16" | "4:3" | "1:1";

export interface VideoCaptions {
  /** Path below `public/`, a WebVTT file. */
  src: string;
  /** BCP 47 language tag, e.g. "en". */
  lang: string;
  label: string;
}

export interface VideoMessage {
  /** Lowercase letters, digits and dashes; also the folder name below `public/computer/videos/`. */
  id: VideoId;
  title: string;
  subtitle?: string;
  /** Shown as written, e.g. "12 March". */
  date?: string;
  /** Path below `public/`, an H.264 + AAC MP4: "/computer/videos/<id>/video.mp4". */
  src: string;
  /** Path below `public/`, a JPEG or WebP still. */
  poster?: string;
  captions?: VideoCaptions;
  /** Shape of the picture, so the player reserves the right box (portrait phone footage is "9:16"). */
  aspect: VideoAspect;
  durationSec?: number;
}

/** The owner's videos. Empty until the first real one is added; the section shows a gentle empty state. */
export const VIDEOS: readonly VideoMessage[] = [];

export const VIDEO_ROOT = "/computer/videos/";

export const findVideo = (id: VideoId, list: readonly VideoMessage[] = VIDEOS): VideoMessage | undefined =>
  list.find((v) => v.id === id);

const RATIOS: Record<VideoAspect, number> = { "16:9": 16 / 9, "9:16": 9 / 16, "4:3": 4 / 3, "1:1": 1 };

/** Width ÷ height. */
export const aspectRatio = (aspect: VideoAspect): number => RATIOS[aspect];

export const isPortraitAspect = (aspect: VideoAspect): boolean => RATIOS[aspect] < 1;

/** "1:05" for 65 seconds; null when the length is unknown. */
export function formatDuration(sec: number | undefined): string | null {
  if (sec === undefined || !Number.isFinite(sec) || sec < 0) return null;
  const whole = Math.round(sec);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Everything wrong with a list of videos, as readable lines (empty when it is fine). */
export function validateVideos(list: readonly VideoMessage[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const v of list) {
    const at = `video "${v.id}"`;
    if (!ID_PATTERN.test(v.id)) problems.push(`${at}: id must be lowercase letters, digits and dashes`);
    if (seen.has(v.id)) problems.push(`${at}: duplicate id`);
    seen.add(v.id);
    if (!v.title.trim()) problems.push(`${at}: title is empty`);
    if (!(v.aspect in RATIOS)) problems.push(`${at}: unknown aspect "${v.aspect}"`);
    const folder = `${VIDEO_ROOT}${v.id}/`;
    if (!v.src.startsWith(folder) || !v.src.toLowerCase().endsWith(".mp4"))
      problems.push(`${at}: src must be an .mp4 inside ${folder}`);
    if (v.poster && (!v.poster.startsWith(folder) || !/\.(jpe?g|webp|png)$/i.test(v.poster)))
      problems.push(`${at}: poster must be a .jpg, .webp or .png inside ${folder}`);
    if (v.captions) {
      if (!v.captions.src.startsWith(folder) || !v.captions.src.toLowerCase().endsWith(".vtt"))
        problems.push(`${at}: captions must be a .vtt inside ${folder}`);
      if (!v.captions.lang.trim() || !v.captions.label.trim()) problems.push(`${at}: captions need a lang and a label`);
    }
    if (v.durationSec !== undefined && !(v.durationSec > 0)) problems.push(`${at}: durationSec must be positive`);
  }
  return problems;
}
