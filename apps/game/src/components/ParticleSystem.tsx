import { useFrame } from "@react-three/fiber";
import { useGameStore } from "../stores/gameStore";

export function ParticleSystem() {
  const particles = useGameStore((state) => state.particles);

  useFrame((_, delta) => {
    useGameStore.getState().tickParticles(Math.min(delta, 0.05));
  });

  return (
    <group>
      {particles.map((particle) => {
        const alpha = Math.max(0, particle.life / particle.maxLife);
        return (
          <mesh key={particle.id} position={particle.position} scale={particle.size * alpha}>
            <sphereGeometry args={[1, 10, 10]} />
            <meshBasicMaterial color={particle.color} transparent opacity={alpha} />
          </mesh>
        );
      })}
    </group>
  );
}
