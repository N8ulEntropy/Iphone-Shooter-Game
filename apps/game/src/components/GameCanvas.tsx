import { Suspense } from "react";
import { Environment, Sky } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { now } from "@iphone-shooter/shared";
import { Arena } from "./Arena";
import { Enemies } from "./Enemies";
import { ParticleSystem } from "./ParticleSystem";
import { PlayerController } from "./PlayerController";
import { useGameStore } from "../stores/gameStore";

export function GameCanvas() {
  return (
    <Canvas
      className="game-canvas"
      camera={{ fov: 72, position: [0, 2, 8], near: 0.1, far: 180 }}
      dpr={[1, 2]}
      shadows
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <color attach="background" args={["#101111"]} />
      <fog attach="fog" args={["#101111", 22, 78]} />
      <Suspense fallback={null}>
        <Sky sunPosition={[12, 10, 4]} turbidity={2.6} rayleigh={0.45} mieCoefficient={0.015} mieDirectionalG={0.55} />
        <ambientLight intensity={0.28} />
        <directionalLight castShadow position={[8, 16, 6]} intensity={1.65} shadow-mapSize={[2048, 2048]} />
        <pointLight position={[-8, 5, -8]} color="#5eead4" intensity={2.8} distance={15} />
        <pointLight position={[12, 4, -18]} color="#f59e0b" intensity={1.6} distance={18} />
        <Physics gravity={[0, -18, 0]}>
          <GameLoop />
          <Arena />
          <Enemies />
          <ParticleSystem />
          <PlayerController />
        </Physics>
        <Environment preset="warehouse" />
      </Suspense>
    </Canvas>
  );
}

function GameLoop() {
  useFrame((_, delta) => {
    const store = useGameStore.getState();
    if (store.paused || store.player.health <= 0) {
      return;
    }
    store.tickWeapon(now());
    store.tickEnemies(Math.min(delta, 0.05));
  });

  return null;
}
