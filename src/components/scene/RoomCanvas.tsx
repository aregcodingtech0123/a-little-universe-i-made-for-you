"use client";

import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useState } from "react";
import { ACESFilmicToneMapping, PCFShadowMap } from "three";
import { RoomScene, type RoomSceneProps } from "./RoomScene";

interface RoomCanvasProps extends Omit<RoomSceneProps, "quality"> {
  lowPower: boolean;
  onReady: () => void;
}

/**
 * Canvas + renderer configuration. Kept separate from the scene so it can be
 * lazy-loaded client-side only and so quality decisions live in one place.
 */
export default function RoomCanvas({ lowPower, onReady, ...scene }: RoomCanvasProps) {
  const maxDpr = lowPower ? 1.5 : 2;
  const [dpr, setDpr] = useState(maxDpr);

  return (
    <Canvas
      dpr={[1, dpr]}
      shadows={{ type: PCFShadowMap }}
      camera={{ fov: 40, near: 0.05, far: 40, position: [1, 2.2, 6.5] }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onCreated={() => onReady()}
      aria-label="Interactive 3D room"
    >
      {/* Drop resolution if the device cannot hold a steady frame rate. */}
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.5))}
        onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))}
        flipflops={3}
        onFallback={() => setDpr(1)}
      />
      <RoomScene
        {...scene}
        quality={{
          shadowMapSize: lowPower ? 512 : 1024,
          rainCount: lowPower ? 80 : 150,
          snowCount: lowPower ? 70 : 130,
          lowPower,
        }}
      />
    </Canvas>
  );
}
