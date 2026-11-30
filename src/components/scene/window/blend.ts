import type { MutableRefObject } from "react";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";

export interface AtmosphereBlend {
  mix: number;
  from: WindowAtmosphereId;
  to: WindowAtmosphereId;
}

export function createBlend(atmosphere: WindowAtmosphereId): AtmosphereBlend {
  return { mix: 1, from: atmosphere, to: atmosphere };
}

export function blendOpacity(
  kind: WindowAtmosphereId,
  blend: AtmosphereBlend,
): number {
  const on = (a: WindowAtmosphereId) => (a === kind ? 1 : 0);
  return on(blend.from) * (1 - blend.mix) + on(blend.to) * blend.mix;
}

export function starOpacity(blend: AtmosphereBlend): number {
  return (
    (blend.from === "starry" ? 1 - blend.mix : 0) + (blend.to === "starry" ? blend.mix : 0)
  );
}

export function readBlend(ref: MutableRefObject<AtmosphereBlend>): AtmosphereBlend {
  return ref.current;
}