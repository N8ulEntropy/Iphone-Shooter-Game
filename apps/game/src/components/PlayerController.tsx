import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { Euler, Vector3 } from "three";
import { isButtonDown } from "@iphone-shooter/networking";
import { clamp } from "@iphone-shooter/shared";
import { playHit, playShot, resumeAudio } from "../systems/audio";
import { getFilteredMove, useGameStore, type Vec3Tuple } from "../stores/gameStore";

const reusableDirection = new Vector3();
const reusableVelocity = new Vector3();
const reusableForward = new Vector3();
const reusableRight = new Vector3();
const reusableEuler = new Euler(0, 0, 0, "YXZ");

export function PlayerController() {
  const body = useRef<RapierRigidBody>(null);
  const previousMask = useRef(0);
  const yaw = useRef(0);
  const pitch = useRef(0);
  const { camera } = useThree();

  useFrame((_, delta) => {
    const rigidBody = body.current;
    const store = useGameStore.getState();
    if (!rigidBody) {
      return;
    }

    const input = store.controllerInput;
    const currentMask = input.buttonMask;
    const previous = previousMask.current;
    const paused = store.paused || store.player.health <= 0;

    if (isPressed(currentMask, previous, "pause")) {
      store.setPaused(!store.paused);
    }

    if (isPressed(currentMask, previous, "weaponPrev")) {
      store.switchWeapon(-1);
    }
    if (isPressed(currentMask, previous, "weaponNext")) {
      store.switchWeapon(1);
    }
    if (isPressed(currentMask, previous, "reload")) {
      store.reloadWeapon();
    }

    if (!paused) {
      const sensitivity = clamp(input.sensitivity, 0.2, 3);
      yaw.current -= input.look.x * 0.032 * sensitivity;
      pitch.current -= input.look.y * 0.028 * sensitivity;
      pitch.current -= input.motion.rotationRate.x * 0.00012 * sensitivity * delta;
      yaw.current -= input.motion.rotationRate.y * 0.0001 * sensitivity * delta;
      pitch.current = clamp(pitch.current, -1.18, 1.05);

      const move = getFilteredMove(input);
      const speed = 5.4 * (isButtonDown(currentMask, "sprint") ? 1.55 : 1) * (isButtonDown(currentMask, "crouch") ? 0.58 : 1);

      reusableForward.set(Math.sin(yaw.current), 0, -Math.cos(yaw.current));
      reusableRight.set(Math.cos(yaw.current), 0, Math.sin(yaw.current));
      reusableVelocity
        .copy(reusableForward)
        .multiplyScalar(move.y)
        .addScaledVector(reusableRight, move.x)
        .normalize()
        .multiplyScalar(Math.hypot(move.x, move.y) > 0 ? speed : 0);

      const currentVelocity = rigidBody.linvel();
      if (isPressed(currentMask, previous, "jump") && Math.abs(currentVelocity.y) < 0.08) {
        currentVelocity.y = 7;
      }
      rigidBody.setLinvel({ x: reusableVelocity.x, y: currentVelocity.y, z: reusableVelocity.z }, true);

      const translation = rigidBody.translation();
      const eyeHeight = isButtonDown(currentMask, "crouch") ? 0.85 : 1.35;
      camera.position.set(translation.x, translation.y + eyeHeight, translation.z);
      reusableEuler.set(pitch.current, yaw.current, 0, "YXZ");
      camera.rotation.copy(reusableEuler);

      if (isButtonDown(currentMask, "shoot")) {
        camera.getWorldDirection(reusableDirection);
        const shot = store.fireWeapon(
          [camera.position.x, camera.position.y, camera.position.z],
          [reusableDirection.x, reusableDirection.y, reusableDirection.z]
        );
        if (shot.fired) {
          resumeAudio();
          playShot(shot.frequency);
          if (shot.hit) {
            playHit();
          }
        }
      }

      store.updatePlayerPose([translation.x, translation.y, translation.z] as Vec3Tuple, yaw.current, pitch.current);
    }

    previousMask.current = currentMask;
  });

  return (
    <RigidBody ref={body} colliders={false} enabledRotations={[false, false, false]} position={[0, 1.15, 8]} restitution={0.05} friction={0.9}>
      <CapsuleCollider args={[0.52, 0.42]} />
      <mesh visible={false}>
        <capsuleGeometry args={[0.42, 1.04, 8, 16]} />
      </mesh>
    </RigidBody>
  );
}

function isPressed(mask: number, previousMask: number, button: Parameters<typeof isButtonDown>[1]) {
  return isButtonDown(mask, button) && !isButtonDown(previousMask, button);
}
