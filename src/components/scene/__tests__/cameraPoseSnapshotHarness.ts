import { readFileSync } from "node:fs";
import path from "node:path";

const SNAP_PATH = path.join(__dirname, "__snapshots__", "cameraPose.test.ts.snap");

function parseSnapshotBlock(block: string): unknown {
  const jsonish = block.trim().replace(/,(\s*[\]}])/g, "$1");
  return JSON.parse(jsonish) as unknown;
}

/** Home overview pose frozen in `cameraPose.test.ts.snap` (phone portrait cinematic after Task 4.1.2). */
export function readCameraPoseHomeSnapshot(width: number, height: number): {
  position: number[];
  target: number[];
  fov: number;
  shift: number[];
} {
  const text = readFileSync(SNAP_PATH, "utf8");
  const key = `resolvePose: existing views > home view at ${width}x${height} 1`;
  const marker = `exports[\`${key}\`] = \``;
  const start = text.indexOf(marker);
  if (start === -1) {
    throw new Error(`Missing cameraPose home snapshot for ${width}x${height}`);
  }
  const contentStart = start + marker.length;
  const contentEnd = text.indexOf("`;", contentStart);
  if (contentEnd === -1) {
    throw new Error(`Malformed snapshot block for ${width}x${height}`);
  }
  return parseSnapshotBlock(text.slice(contentStart, contentEnd)) as {
    position: number[];
    target: number[];
    fov: number;
    shift: number[];
  };
}