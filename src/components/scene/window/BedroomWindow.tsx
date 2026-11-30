"use client";

import { useRef } from "react";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { localHitBox } from "@/lib/hitVolumes/overview";
import { HitArea } from "../Interactive";
import { AtmosphereBackdrop } from "./backdrop";
import { createBlend } from "./blend";
import { WindowFrame, WindowCurtains } from "./frame";
import { WindowGlass } from "./glass";
import { ExteriorMotion } from "./exteriorMotion";
import { WindowParticles } from "./particles";

export interface BedroomWindowProps {
  atmosphere: WindowAtmosphereId;
  rainCount: number;
  snowCount: number;
  lowPower: boolean;
  animate: boolean;
  reducedMotion: boolean;
  showHitArea: boolean;
}

export function BedroomWindow({
  atmosphere,
  rainCount,
  snowCount,
  lowPower,
  animate,
  reducedMotion,
  showHitArea,
}: BedroomWindowProps) {
  // Written only by AtmosphereBackdrop (it owns the crossfade); everything else reads it.
  const blendRef = useRef(createBlend(atmosphere));

  return (
    <group>
      {showHitArea && <HitArea {...localHitBox("window")} />}
      <WindowFrame />
      <WindowCurtains />
      <AtmosphereBackdrop atmosphere={atmosphere} reducedMotion={reducedMotion} lowPower={lowPower} blendRef={blendRef} />
      <WindowGlass blendRef={blendRef} animate={animate} lowPower={lowPower} />
      <WindowParticles
        blendRef={blendRef}
        rainCount={rainCount}
        snowCount={snowCount}
        animate={animate}
        reducedMotion={reducedMotion}
      />
      <ExteriorMotion blendRef={blendRef} animate={animate} lowPower={lowPower} />
    </group>
  );
}
