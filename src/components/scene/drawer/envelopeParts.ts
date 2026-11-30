import { ExtrudeGeometry, PlaneGeometry, Shape } from "three";

/**
 * Pieces of a small envelope and its folded sheet, sized from the envelope's width and height.
 * (The desk letter has its own private copies, written for its fixed size; they are left alone.)
 */

/** Envelope body folds and flap, drawn in the XY plane facing +z. */
export function envelopeShapes(w: number, h: number) {
  const tri = (a: number[], b: number[], c: number[]) => {
    const s = new Shape();
    s.moveTo(a[0], a[1]);
    s.lineTo(b[0], b[1]);
    s.lineTo(c[0], c[1]);
    s.closePath();
    return s;
  };
  const x = w / 2;
  const y = h / 2;
  return {
    left: tri([-x, -y], [0.008, -0.003], [-x, y]),
    right: tri([x, -y], [x, y], [-0.008, -0.003]),
    bottom: tri([-x, -y], [x, -y], [0, 0.004]),
    // hinged at its own origin, which sits on the envelope's top edge
    flap: tri([-x, 0], [0, -h * 0.58], [x, 0]),
  };
}

/** The two halves of a sheet folded across the middle: written on the front, plain behind. */
export function sheetHalves(width: number, halfHeight: number) {
  const half = (from: number, to: number) => {
    const g = new PlaneGeometry(width, halfHeight);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, from + uv.getY(i) * (to - from));
    return g;
  };
  return { top: half(0.5, 1), bottom: half(0, 0.5) };
}

/** A small raised heart, about `width` metres across, pointing down; extruded towards +z. */
export function heartGeometry(width: number, depth = 0.0015) {
  const k = width / 32;
  const shape = new Shape();
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    if (i === 0) shape.moveTo(x * k, (y + 2.5) * k);
    else shape.lineTo(x * k, (y + 2.5) * k);
  }
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}
