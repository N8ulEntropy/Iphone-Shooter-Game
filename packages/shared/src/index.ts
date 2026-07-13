import type { Vector2 } from "@iphone-shooter/types";

export const PROTOCOL_VERSION = 1;
export const INPUT_SEND_HZ = 60;
export const INPUT_SEND_INTERVAL_MS = 1000 / INPUT_SEND_HZ;
export const HEARTBEAT_INTERVAL_MS = 1000;
export const PEER_TIMEOUT_MS = 6000;
export const SESSION_TTL_MS = 15 * 60 * 1000;
export const SESSION_ID_PATTERN = /^[a-zA-Z0-9_-]{8,24}$/;

export const DEFAULT_CONTROLLER_PORT = 5174;
export const DEFAULT_GAME_PORT = 5173;
export const DEFAULT_SERVER_PORT = 8787;

export function now() {
  return Date.now();
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function lerp(from: number, to: number, alpha: number) {
  return from + (to - from) * clamp(alpha, 0, 1);
}

export function applyDeadZone(value: number, deadZone: number) {
  const magnitude = Math.abs(value);
  if (magnitude <= deadZone) {
    return 0;
  }

  const remapped = (magnitude - deadZone) / (1 - deadZone);
  return Math.sign(value) * clamp(remapped, 0, 1);
}

export function normalizeVector2(vector: Vector2): Vector2 {
  const length = Math.hypot(vector.x, vector.y);
  if (length <= 1) {
    return vector;
  }

  return {
    x: vector.x / length,
    y: vector.y / length
  };
}

export function applyVectorDeadZone(vector: Vector2, deadZone: number): Vector2 {
  return normalizeVector2({
    x: applyDeadZone(vector.x, deadZone),
    y: applyDeadZone(vector.y, deadZone)
  });
}

export function isValidSessionId(value: string) {
  return SESSION_ID_PATTERN.test(value);
}

export function safeNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
