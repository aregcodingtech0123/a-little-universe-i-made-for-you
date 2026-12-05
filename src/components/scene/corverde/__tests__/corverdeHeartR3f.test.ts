import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const corverdeTsx = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "Corverde.tsx"),
  "utf8",
);

describe("Corverde heart iris R3F contract", () => {
  it("does not declare heart iris meshes in JSX (imperative attach avoids R3F prop fights)", () => {
    expect(corverdeTsx).not.toMatch(/ref=\{heartIris\}/);
    expect(corverdeTsx).toMatch(/attachHeart/);
    expect(corverdeTsx).toMatch(/FACE_FRAME_PRIORITY/);
    expect(corverdeTsx).toMatch(/state\.gl\.render\(state\.scene, state\.camera\)/);
  });
});