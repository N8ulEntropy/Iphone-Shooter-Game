import { useEffect, useRef } from "react";
import { buttonsToMask } from "@iphone-shooter/networking";
import { now } from "@iphone-shooter/shared";
import type { ControllerButton } from "@iphone-shooter/types";
import { createEmptyInputFrame, useGameStore } from "../stores/gameStore";

export function useKeyboardFallback() {
  const keys = useRef(new Set<string>());
  const mouseButtons = useRef(new Set<number>());
  const lookDelta = useRef({ x: 0, y: 0 });
  const sequence = useRef(0);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      keys.current.add(event.code);
      if (event.code === "Escape") {
        event.preventDefault();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      keys.current.delete(event.code);
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement) {
        lookDelta.current.x += event.movementX / 12;
        lookDelta.current.y += event.movementY / 12;
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      mouseButtons.current.add(event.button);
      if (!document.pointerLockElement) {
        void document.body.requestPointerLock();
      }
    };

    const handleMouseUp = (event: MouseEvent) => {
      mouseButtons.current.delete(event.button);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);

    let frameId = 0;
    const tick = () => {
      if (!useGameStore.getState().controllerConnected) {
        const frame = createEmptyInputFrame();
        frame.sequence = sequence.current++;
        frame.clientTime = now();
        frame.move = {
          x: axis("KeyD", "KeyA", keys.current),
          y: axis("KeyW", "KeyS", keys.current)
        };
        frame.look = {
          x: lookDelta.current.x,
          y: lookDelta.current.y
        };
        frame.sensitivity = 1;
        frame.buttonMask = buttonsToMask({
          shoot: mouseButtons.current.has(0),
          reload: keys.current.has("KeyR"),
          jump: keys.current.has("Space"),
          sprint: keys.current.has("ShiftLeft") || keys.current.has("ShiftRight"),
          crouch: keys.current.has("ControlLeft") || keys.current.has("ControlRight"),
          weaponPrev: keys.current.has("KeyQ"),
          weaponNext: keys.current.has("KeyE"),
          grenade: keys.current.has("KeyG"),
          pause: keys.current.has("Escape"),
          calibrate: keys.current.has("KeyC")
        } satisfies Record<ControllerButton, boolean>);
        useGameStore.getState().setControllerInput(frame);
      }

      lookDelta.current = { x: 0, y: 0 };
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);
}

function axis(positive: string, negative: string, keys: Set<string>) {
  return Number(keys.has(positive)) - Number(keys.has(negative));
}
