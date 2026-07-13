export type SessionRole = "game" | "controller";

export type ConnectionPhase =
  | "idle"
  | "connecting"
  | "pairing"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";

export type ConnectionQuality = "excellent" | "good" | "fair" | "poor" | "offline";

export type ControllerButton =
  | "shoot"
  | "reload"
  | "jump"
  | "sprint"
  | "crouch"
  | "weaponPrev"
  | "weaponNext"
  | "grenade"
  | "pause"
  | "calibrate";

export interface Vector2 {
  x: number;
  y: number;
}

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface MotionSnapshot {
  orientation: {
    alpha: number;
    beta: number;
    gamma: number;
    absolute: boolean;
  };
  acceleration: Vector3;
  rotationRate: Vector3;
}

export interface ControllerInputFrame {
  sequence: number;
  clientTime: number;
  move: Vector2;
  look: Vector2;
  motion: MotionSnapshot;
  buttonMask: number;
  sensitivity: number;
  deadZone: number;
  batteryLevel: number | null;
}

export interface PairingSession {
  sessionId: string;
  token: string;
  controllerUrl: string;
  qrSvgUrl: string;
  expiresAt: number;
}

export interface PeerStatus {
  role: SessionRole;
  connected: boolean;
  quality: ConnectionQuality;
  pingMs: number | null;
  batteryLevel?: number | null;
}

export interface EnemySnapshot {
  id: string;
  health: number;
  position: Vector3;
}

export interface GameStateSnapshot {
  health: number;
  armor: number;
  ammoInMag: number;
  ammoReserve: number;
  weaponIndex: number;
  enemies: EnemySnapshot[];
}

export type ClientPacket =
  | {
      v: number;
      t: "game:create";
      clientId: string;
      controllerOrigin?: string;
    }
  | {
      v: number;
      t: "controller:join";
      sessionId: string;
      token: string;
      clientId: string;
      reconnectKey?: string;
    }
  | {
      v: number;
      t: "controller:input";
      sessionId: string;
      frame: ControllerInputFrame;
    }
  | {
      v: number;
      t: "game:state";
      sessionId: string;
      snapshot: GameStateSnapshot;
    }
  | {
      v: number;
      t: "ping";
      id: string;
      clientTime: number;
    }
  | {
      v: number;
      t: "pong";
      id: string;
      clientTime: number;
      serverTime: number;
    };

export type ServerPacket =
  | {
      v: number;
      t: "game:session";
      session: PairingSession;
    }
  | {
      v: number;
      t: "controller:ready";
      sessionId: string;
      reconnectKey: string;
    }
  | {
      v: number;
      t: "controller:input";
      sessionId: string;
      frame: ControllerInputFrame;
    }
  | {
      v: number;
      t: "game:state";
      sessionId: string;
      snapshot: GameStateSnapshot;
    }
  | {
      v: number;
      t: "peer:status";
      sessionId: string;
      status: PeerStatus;
    }
  | {
      v: number;
      t: "heartbeat";
      serverTime: number;
    }
  | {
      v: number;
      t: "pong";
      id: string;
      clientTime: number;
      serverTime: number;
    }
  | {
      v: number;
      t: "error";
      code: "bad-packet" | "bad-session" | "bad-token" | "session-full" | "server-error";
      message: string;
    };

export type AnyPacket = ClientPacket | ServerPacket;
