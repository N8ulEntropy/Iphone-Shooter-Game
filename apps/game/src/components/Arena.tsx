import { RigidBody } from "@react-three/rapier";

const cratePositions: Array<[number, number, number]> = [
  [-4, 0.75, -7],
  [4.5, 0.75, -9],
  [9, 0.75, -18],
  [-8, 0.75, -20],
  [0, 0.75, -30]
];

export function Arena() {
  return (
    <group>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh receiveShadow position={[0, -0.05, -12]}>
          <boxGeometry args={[48, 0.1, 72]} />
          <meshStandardMaterial color="#2a2926" roughness={0.86} metalness={0.08} />
        </mesh>
      </RigidBody>

      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, -12]}>
        <planeGeometry args={[48, 72, 48, 72]} />
        <meshStandardMaterial color="#3b3a34" wireframe opacity={0.18} transparent />
      </mesh>

      <Wall position={[0, 2, -48]} scale={[48, 4, 0.5]} />
      <Wall position={[-24, 2, -12]} scale={[0.5, 4, 72]} />
      <Wall position={[24, 2, -12]} scale={[0.5, 4, 72]} />
      <Wall position={[0, 2, 24]} scale={[48, 4, 0.5]} />

      {cratePositions.map((position, index) => (
        <RigidBody key={`${position.join("-")}-${index}`} type="dynamic" colliders="cuboid" position={position} restitution={0.15} friction={0.9}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.5, 1.5, 1.5]} />
            <meshStandardMaterial color={index % 2 === 0 ? "#7a6a52" : "#315b5a"} roughness={0.72} metalness={0.12} />
          </mesh>
        </RigidBody>
      ))}

      <group position={[0, 0.03, -19]}>
        {Array.from({ length: 9 }).map((_, index) => (
          <mesh key={index} position={[(index - 4) * 4.5, 0, 0]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[1.2, 1.25, 36]} />
            <meshBasicMaterial color={index % 3 === 0 ? "#5eead4" : "#b8b3a7"} opacity={0.3} transparent />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Wall({ position, scale }: { position: [number, number, number]; scale: [number, number, number] }) {
  return (
    <RigidBody type="fixed" colliders="cuboid">
      <mesh castShadow receiveShadow position={position} scale={scale}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#262626" roughness={0.7} metalness={0.22} />
      </mesh>
    </RigidBody>
  );
}
