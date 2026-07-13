import { PROTOCOL_VERSION, clamp } from "@iphone-shooter/shared";
import type { AnyPacket, ConnectionQuality, ControllerButton, ControllerInputFrame } from "@iphone-shooter/types";

export const buttonBits: Record<ControllerButton, number> = {
  shoot: 1 << 0,
  reload: 1 << 1,
  jump: 1 << 2,
  sprint: 1 << 3,
  crouch: 1 << 4,
  weaponPrev: 1 << 5,
  weaponNext: 1 << 6,
  grenade: 1 << 7,
  pause: 1 << 8,
  calibrate: 1 << 9
};

export function createClientId(prefix: string) {
  const random = cryptoLikeRandom().slice(0, 10);
  return `${prefix}-${random}`;
}

export function buttonsToMask(buttons: Partial<Record<ControllerButton, boolean>>) {
  let mask = 0;
  for (const [button, pressed] of Object.entries(buttons) as Array<[ControllerButton, boolean | undefined]>) {
    if (pressed) {
      mask |= buttonBits[button];
    }
  }
  return mask;
}

export function isButtonDown(mask: number, button: ControllerButton) {
  return (mask & buttonBits[button]) !== 0;
}

export function encodePacket(packet: AnyPacket) {
  return JSON.stringify(packet);
}

export function decodePacket(raw: unknown): AnyPacket | null {
  if (typeof raw !== "string") {
    return null;
  }

  try {
    const decoded = JSON.parse(raw) as Partial<AnyPacket>;
    if (decoded.v !== PROTOCOL_VERSION || typeof decoded.t !== "string") {
      return null;
    }
    return decoded as AnyPacket;
  } catch {
    return null;
  }
}

export function makePingId() {
  return `${Date.now().toString(36)}-${cryptoLikeRandom().slice(0, 8)}`;
}

export function classifyConnectionQuality(pingMs: number | null, lastMessageAgeMs: number): ConnectionQuality {
  if (lastMessageAgeMs > 5000) {
    return "offline";
  }
  if (pingMs === null) {
    return "good";
  }
  if (pingMs <= 45) {
    return "excellent";
  }
  if (pingMs <= 90) {
    return "good";
  }
  if (pingMs <= 160) {
    return "fair";
  }
  return "poor";
}

export function compactInputFrame(frame: ControllerInputFrame): ControllerInputFrame {
  return {
    sequence: frame.sequence,
    clientTime: frame.clientTime,
    move: {
      x: roundAxis(frame.move.x),
      y: roundAxis(frame.move.y)
    },
    look: {
      x: roundAxis(frame.look.x),
      y: roundAxis(frame.look.y)
    },
    motion: {
      orientation: {
        alpha: roundMotion(frame.motion.orientation.alpha),
        beta: roundMotion(frame.motion.orientation.beta),
        gamma: roundMotion(frame.motion.orientation.gamma),
        absolute: frame.motion.orientation.absolute
      },
      acceleration: {
        x: roundMotion(frame.motion.acceleration.x),
        y: roundMotion(frame.motion.acceleration.y),
        z: roundMotion(frame.motion.acceleration.z)
      },
      rotationRate: {
        x: roundMotion(frame.motion.rotationRate.x),
        y: roundMotion(frame.motion.rotationRate.y),
        z: roundMotion(frame.motion.rotationRate.z)
      }
    },
    buttonMask: frame.buttonMask,
    sensitivity: roundAxis(clamp(frame.sensitivity, 0.2, 3)),
    deadZone: roundAxis(clamp(frame.deadZone, 0, 0.45)),
    batteryLevel: frame.batteryLevel === null ? null : Math.round(clamp(frame.batteryLevel, 0, 1) * 100) / 100
  };
}

export class LatencyTracker {
  private readonly samples: number[] = [];

  add(sampleMs: number) {
    if (!Number.isFinite(sampleMs) || sampleMs < 0) {
      return;
    }
    this.samples.push(sampleMs);
    if (this.samples.length > 20) {
      this.samples.shift();
    }
  }

  get average() {
    if (this.samples.length === 0) {
      return null;
    }
    const total = this.samples.reduce((sum, sample) => sum + sample, 0);
    return Math.round(total / this.samples.length);
  }
}

export function resolveBrowserWsUrl(explicit?: string | null, fallbackPort = 8787) {
  if (explicit) {
    return explicit;
  }
  if (typeof window === "undefined") {
    return `ws://localhost:${fallbackPort}/ws`;
  }
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.hostname}:${fallbackPort}/ws`;
}

function roundAxis(value: number) {
  return Math.round(value * 1000) / 1000;
}

function roundMotion(value: number) {
  return Math.round(value * 100) / 100;
}

function cryptoLikeRandom() {
  const globalCrypto = globalThis.crypto;
  if (globalCrypto?.getRandomValues) {
    const buffer = new Uint8Array(12);
    globalCrypto.getRandomValues(buffer);
    return Array.from(buffer, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(36).slice(2);
}
