import { useCallback, useEffect, useRef, useState } from "react";
import { safeNumber } from "@iphone-shooter/shared";
import type { MotionSnapshot } from "@iphone-shooter/types";

type MotionPermission = "prompt" | "granted" | "denied" | "unsupported";
type MotionPermissionCtor = {
  requestPermission?: () => Promise<PermissionState>;
};

const emptyMotion: MotionSnapshot = {
  orientation: {
    alpha: 0,
    beta: 0,
    gamma: 0,
    absolute: false
  },
  acceleration: { x: 0, y: 0, z: 0 },
  rotationRate: { x: 0, y: 0, z: 0 }
};

export function useMotionInput() {
  const [permission, setPermission] = useState<MotionPermission>(() =>
    "DeviceMotionEvent" in window || "DeviceOrientationEvent" in window ? "prompt" : "unsupported"
  );
  const motionRef = useRef<MotionSnapshot>(emptyMotion);
  const baselineRef = useRef({ alpha: 0, beta: 0, gamma: 0 });

  const calibrate = useCallback(() => {
    baselineRef.current = {
      alpha: motionRef.current.orientation.alpha,
      beta: motionRef.current.orientation.beta,
      gamma: motionRef.current.orientation.gamma
    };
    navigator.vibrate?.([8, 24, 8]);
  }, []);

  const getMotion = useCallback(() => motionRef.current, []);

  const requestPermission = useCallback(async () => {
    if (permission === "unsupported") {
      return;
    }

    try {
      const motionCtor = window.DeviceMotionEvent as unknown as MotionPermissionCtor | undefined;
      const orientationCtor = window.DeviceOrientationEvent as unknown as MotionPermissionCtor | undefined;
      const results = await Promise.all([
        motionCtor?.requestPermission?.() ?? Promise.resolve("granted" as PermissionState),
        orientationCtor?.requestPermission?.() ?? Promise.resolve("granted" as PermissionState)
      ]);

      const granted = results.every((result) => result === "granted");
      setPermission(granted ? "granted" : "denied");
      if (granted) {
        navigator.vibrate?.(18);
      }
    } catch {
      setPermission("denied");
    }
  }, [permission]);

  useEffect(() => {
    if (permission !== "granted") {
      return;
    }

    const handleMotion = (event: DeviceMotionEvent) => {
      motionRef.current = {
        ...motionRef.current,
        acceleration: {
          x: safeNumber(event.accelerationIncludingGravity?.x),
          y: safeNumber(event.accelerationIncludingGravity?.y),
          z: safeNumber(event.accelerationIncludingGravity?.z)
        },
        rotationRate: {
          x: safeNumber(event.rotationRate?.beta),
          y: safeNumber(event.rotationRate?.gamma),
          z: safeNumber(event.rotationRate?.alpha)
        }
      };
    };

    const handleOrientation = (event: DeviceOrientationEvent) => {
      motionRef.current = {
        ...motionRef.current,
        orientation: {
          alpha: safeNumber(event.alpha) - baselineRef.current.alpha,
          beta: safeNumber(event.beta) - baselineRef.current.beta,
          gamma: safeNumber(event.gamma) - baselineRef.current.gamma,
          absolute: event.absolute
        }
      };
    };

    window.addEventListener("devicemotion", handleMotion, { passive: true });
    window.addEventListener("deviceorientation", handleOrientation, { passive: true });

    return () => {
      window.removeEventListener("devicemotion", handleMotion);
      window.removeEventListener("deviceorientation", handleOrientation);
    };
  }, [permission]);

  return {
    permission,
    requestPermission,
    calibrate,
    getMotion
  };
}
