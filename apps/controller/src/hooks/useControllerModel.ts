import { useCallback, useMemo, useRef, useState, type MutableRefObject } from "react";
import { clamp } from "@iphone-shooter/shared";
import type { ControllerButton, Vector2 } from "@iphone-shooter/types";

export interface ControllerModel {
  moveRef: MutableRefObject<Vector2>;
  buttonsRef: MutableRefObject<Partial<Record<ControllerButton, boolean>>>;
  sensitivityRef: MutableRefObject<number>;
  deadZoneRef: MutableRefObject<number>;
  sensitivity: number;
  deadZone: number;
  setMove: (move: Vector2) => void;
  addLook: (look: Vector2) => void;
  consumeLook: () => Vector2;
  setButton: (button: ControllerButton, pressed: boolean) => void;
  pulseButton: (button: ControllerButton, durationMs?: number) => void;
  setSensitivity: (sensitivity: number) => void;
  setDeadZone: (deadZone: number) => void;
}

export function useControllerModel(): ControllerModel {
  const moveRef = useRef<Vector2>({ x: 0, y: 0 });
  const lookRef = useRef<Vector2>({ x: 0, y: 0 });
  const buttonsRef = useRef<Partial<Record<ControllerButton, boolean>>>({});
  const sensitivityRef = useRef(1);
  const deadZoneRef = useRef(0.08);
  const [sensitivity, setSensitivityState] = useState(1);
  const [deadZone, setDeadZoneState] = useState(0.08);

  const setMove = useCallback((move: Vector2) => {
    moveRef.current = move;
  }, []);

  const addLook = useCallback((look: Vector2) => {
    lookRef.current = {
      x: clamp(lookRef.current.x + look.x, -10, 10),
      y: clamp(lookRef.current.y + look.y, -10, 10)
    };
  }, []);

  const consumeLook = useCallback(() => {
    const look = lookRef.current;
    lookRef.current = { x: 0, y: 0 };
    return look;
  }, []);

  const setButton = useCallback((button: ControllerButton, pressed: boolean) => {
    buttonsRef.current = {
      ...buttonsRef.current,
      [button]: pressed
    };
    if (pressed) {
      navigator.vibrate?.(10);
    }
  }, []);

  const pulseButton = useCallback(
    (button: ControllerButton, durationMs = 80) => {
      setButton(button, true);
      window.setTimeout(() => setButton(button, false), durationMs);
    },
    [setButton]
  );

  const setSensitivity = useCallback((value: number) => {
    const next = clamp(value, 0.2, 3);
    sensitivityRef.current = next;
    setSensitivityState(next);
  }, []);

  const setDeadZone = useCallback((value: number) => {
    const next = clamp(value, 0, 0.45);
    deadZoneRef.current = next;
    setDeadZoneState(next);
  }, []);

  return useMemo(
    () => ({
      moveRef,
      buttonsRef,
      sensitivityRef,
      deadZoneRef,
      sensitivity,
      deadZone,
      setMove,
      addLook,
      consumeLook,
      setButton,
      pulseButton,
      setSensitivity,
      setDeadZone
    }),
    [addLook, consumeLook, deadZone, pulseButton, sensitivity, setButton, setDeadZone, setMove, setSensitivity]
  );
}
