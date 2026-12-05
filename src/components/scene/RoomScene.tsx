"use client";

import type { ThreeEvent } from "@react-three/fiber";
import type { HotspotId } from "@/lib/hotspots";
import type { DeskInteraction, DomeInteraction } from "./desk/motion";
import type { DomeFocusPhase } from "@/lib/celestialDomeFocus";
import type { LibraryInteraction } from "./library/motion";
import type { DrawerInteraction } from "./drawer/motion";
import type { PhotoInteraction } from "./photos/motion";
import { CameraRig } from "./CameraRig";
import { Interactive } from "./Interactive";
import { Lighting, StaticShadows } from "./Lighting";
import { RoomShell } from "./room/RoomShell";
import { SetDressing } from "./room/SetDressing";
import { Desk } from "./objects/Desk";
import { Bookshelf } from "./objects/Bookshelf";
import { CelestialDomeItem } from "./desk/CelestialDomeItem";
import { DeskOverviewHitAreas } from "./desk/DeskOverviewHitAreas";
import { BedroomWindow } from "./window/BedroomWindow";
import { ROOM, WINDOW } from "./room/dimensions";
import type { WindowAtmosphereId } from "@/lib/windowAtmospheres";
import { PhotoWall } from "./objects/PhotoWall";
import { Nightstand } from "./objects/Nightstand";
import { Computer } from "./objects/Computer";
import type { SpotKey } from "@/lib/corverde/anchors";
import { Corverde, type CorverdeSceneProps } from "./corverde/Corverde";

export interface SceneQuality {
  shadowMapSize: number;
  rainCount: number;
  snowCount: number;
  /** Coarse-pointer devices: smaller exterior textures, only the visible ones resident. */
  lowPower: boolean;
}

export interface RoomSceneProps {
  selected: HotspotId | null;
  interactive: boolean;
  reducedMotion: boolean;
  parallax: boolean;
  quality: SceneQuality;
  desk: DeskInteraction;
  dome: DomeInteraction;
  domeFocusPhase: DomeFocusPhase;
  onDomeFocusSettle: (leg: "in" | "out") => void;
  musicBox: DeskInteraction;
  library: LibraryInteraction;
  drawer: DrawerInteraction;
  photos: PhotoInteraction;
  atmosphere: WindowAtmosphereId;
  /** The desk lamp would sit in front of the window pane; hide it while that view is framed. */
  deskLampHidden: boolean;
  onSelect: (id: HotspotId) => void;
  onHover: (id: HotspotId | null) => void;
  onArrive: (destination: HotspotId | null) => void;
  /** The camera is at (or flying to) Corverde. */
  closeUp: boolean;
  closeUpSpot: SpotKey | null;
  onCloseUpSettle: (closeUp: boolean) => void;
  /** The little companion; null while it is hidden. */
  corverde: CorverdeSceneProps | null;
}

/**
 * R3F only raycasts objects that have handlers, so plain walls would not block
 * the pointer. Giving occluders swallowing handlers stops clicks "through" walls.
 */
const stop = (e: ThreeEvent<PointerEvent | MouseEvent>) => e.stopPropagation();
const occluder = { onPointerOver: stop, onClick: stop };

export function RoomScene({
  selected,
  interactive,
  reducedMotion,
  parallax,
  quality,
  desk,
  dome,
  domeFocusPhase,
  onDomeFocusSettle,
  musicBox,
  library,
  drawer,
  photos,
  atmosphere,
  deskLampHidden,
  onSelect,
  onHover,
  onArrive,
  closeUp,
  closeUpSpot,
  onCloseUpSettle,
  corverde,
}: RoomSceneProps) {
  const animate = !reducedMotion;
  const hotspot = { enabled: interactive, onSelect, onHover };

  return (
    <>
      <color attach="background" args={["#0a0f1d"]} />
      <CameraRig
        destination={selected}
        reducedMotion={reducedMotion}
        parallax={parallax}
        onArrive={onArrive}
        closeUp={closeUp}
        closeUpSpot={closeUpSpot}
        onSettle={onCloseUpSettle}
        domeFocusPhase={domeFocusPhase}
        onDomeFocusSettle={onDomeFocusSettle}
      />
      <Lighting shadowMapSize={quality.shadowMapSize} animate={animate} />
      <StaticShadows />

      <group {...occluder}>
        <RoomShell />
        <SetDressing animate={animate} />
      </group>

      <group position={[WINDOW.centerX, 0, ROOM.backZ + 0.33]}>
        <CelestialDomeItem dome={dome} animate={animate} />
      </group>
      <Interactive id="desk" {...hotspot}>
        <Desk desk={desk} animate={animate} lampHidden={deskLampHidden} />
        {interactive && <DeskOverviewHitAreas />}
      </Interactive>
      <Interactive id="bookshelf" {...hotspot}>
        <Bookshelf library={library} animate={animate} />
      </Interactive>
      <Interactive id="window" {...hotspot}>
        <BedroomWindow
          atmosphere={atmosphere}
          rainCount={quality.rainCount}
          snowCount={quality.snowCount}
          lowPower={quality.lowPower}
          animate={animate}
          reducedMotion={reducedMotion}
          showHitArea={interactive}
        />
      </Interactive>
      <Interactive id="photos" {...hotspot}>
        <PhotoWall animate={animate} focused={selected === "photos"} photos={photos} />
      </Interactive>
      <Interactive id="drawer" {...hotspot}>
        <Nightstand drawer={drawer} musicBox={musicBox} animate={animate} focused={selected === "drawer"} />
      </Interactive>
      <Interactive id="computer" {...hotspot}>
        <Computer focused={selected === "computer"} animate={animate} />
      </Interactive>
      {/* after the camera rig, so it reads this frame's camera */}
      {corverde && <Corverde {...corverde} />}
    </>
  );
}
