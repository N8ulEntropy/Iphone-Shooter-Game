import { useMemo } from "react";
import { Billboard } from "@react-three/drei";
import { useGameStore } from "../stores/gameStore";

export function Enemies() {
  const enemies = useGameStore((state) => state.enemies);

  return (
    <group>
      {enemies.map((enemy) => (
        <group key={enemy.id} position={enemy.position}>
          <mesh castShadow>
            <capsuleGeometry args={[0.45, 1.05, 8, 16]} />
            <meshStandardMaterial color={enemy.health / enemy.maxHealth > 0.45 ? "#d14f4f" : "#f59e0b"} roughness={0.55} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.82, -0.34]} castShadow>
            <sphereGeometry args={[0.18, 16, 16]} />
            <meshStandardMaterial color="#f6f1df" roughness={0.38} />
          </mesh>
          <HealthBar health={enemy.health} maxHealth={enemy.maxHealth} />
        </group>
      ))}
    </group>
  );
}

function HealthBar({ health, maxHealth }: { health: number; maxHealth: number }) {
  const scale = useMemo(() => Math.max(0.05, health / maxHealth), [health, maxHealth]);

  return (
    <Billboard position={[0, 1.45, 0]}>
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[1.2, 0.08]} />
        <meshBasicMaterial color="#1f1f1f" />
      </mesh>
      <mesh position={[-0.6 + scale * 0.6, 0, 0.01]} scale={[scale, 1, 1]}>
        <planeGeometry args={[1.2, 0.08]} />
        <meshBasicMaterial color={scale > 0.45 ? "#5eead4" : "#fb7185"} />
      </mesh>
    </Billboard>
  );
}
