import { create } from "zustand";
import { applyVectorDeadZone, clamp, now } from "@iphone-shooter/shared";
import type {
  ConnectionPhase,
  ConnectionQuality,
  ControllerInputFrame,
  EnemySnapshot,
  GameStateSnapshot,
  PairingSession,
  Vector2,
  Vector3
} from "@iphone-shooter/types";
import { WEAPONS, type WeaponDefinition } from "../systems/weapons";

export type Vec3Tuple = [number, number, number];

export interface EnemyState {
  id: string;
  position: Vec3Tuple;
  health: number;
  maxHealth: number;
  speed: number;
}

export interface ParticleState {
  id: string;
  position: Vec3Tuple;
  velocity: Vec3Tuple;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface WeaponState extends WeaponDefinition {
  ammoInMag: number;
  ammoReserve: number;
  nextReadyAt: number;
  reloadingUntil: number;
}

interface ShotResult {
  fired: boolean;
  hit: boolean;
  frequency: number;
}

interface GameStore {
  phase: ConnectionPhase;
  socketError: string | null;
  session: PairingSession | null;
  controllerInput: ControllerInputFrame;
  controllerConnected: boolean;
  controllerQuality: ConnectionQuality;
  linkPingMs: number | null;
  controllerBattery: number | null;
  player: {
    position: Vec3Tuple;
    yaw: number;
    pitch: number;
    health: number;
    armor: number;
  };
  weapons: WeaponState[];
  weaponIndex: number;
  enemies: EnemyState[];
  particles: ParticleState[];
  kills: number;
  paused: boolean;
  lastEnemyHitAt: number;
  setPhase: (phase: ConnectionPhase) => void;
  setSocketError: (message: string | null) => void;
  setSession: (session: PairingSession | null) => void;
  setControllerInput: (frame: ControllerInputFrame) => void;
  setControllerStatus: (connected: boolean, quality: ConnectionQuality, batteryLevel?: number | null) => void;
  setLinkPing: (pingMs: number | null) => void;
  updatePlayerPose: (position: Vec3Tuple, yaw: number, pitch: number) => void;
  setPaused: (paused: boolean) => void;
  switchWeapon: (direction: 1 | -1) => void;
  reloadWeapon: () => void;
  tickWeapon: (timeMs: number) => void;
  fireWeapon: (origin: Vec3Tuple, direction: Vec3Tuple) => ShotResult;
  tickEnemies: (delta: number) => void;
  tickParticles: (delta: number) => void;
  snapshot: () => GameStateSnapshot;
}

export const createEmptyInputFrame = (): ControllerInputFrame => ({
  sequence: 0,
  clientTime: now(),
  move: { x: 0, y: 0 },
  look: { x: 0, y: 0 },
  motion: {
    orientation: {
      alpha: 0,
      beta: 0,
      gamma: 0,
      absolute: false
    },
    acceleration: { x: 0, y: 0, z: 0 },
    rotationRate: { x: 0, y: 0, z: 0 }
  },
  buttonMask: 0,
  sensitivity: 1,
  deadZone: 0.08,
  batteryLevel: null
});

export const useGameStore = create<GameStore>((set, get) => ({
  phase: "idle",
  socketError: null,
  session: null,
  controllerInput: createEmptyInputFrame(),
  controllerConnected: false,
  controllerQuality: "offline",
  linkPingMs: null,
  controllerBattery: null,
  player: {
    position: [0, 1.15, 8],
    yaw: 0,
    pitch: 0,
    health: 100,
    armor: 60
  },
  weapons: WEAPONS.map((weapon) => ({
    ...weapon,
    ammoInMag: weapon.magazineSize,
    ammoReserve: weapon.reserveAmmo,
    nextReadyAt: 0,
    reloadingUntil: 0
  })),
  weaponIndex: 0,
  enemies: createEnemies(),
  particles: [],
  kills: 0,
  paused: false,
  lastEnemyHitAt: 0,
  setPhase: (phase) => set({ phase }),
  setSocketError: (socketError) => set({ socketError }),
  setSession: (session) => set({ session }),
  setControllerInput: (controllerInput) => set({ controllerInput }),
  setControllerStatus: (controllerConnected, controllerQuality, controllerBattery = null) =>
    set({ controllerConnected, controllerQuality, controllerBattery }),
  setLinkPing: (linkPingMs) => set({ linkPingMs }),
  updatePlayerPose: (position, yaw, pitch) =>
    set((state) => ({
      player: {
        ...state.player,
        position,
        yaw,
        pitch
      }
    })),
  setPaused: (paused) => set({ paused }),
  switchWeapon: (direction) =>
    set((state) => ({
      weaponIndex: (state.weaponIndex + direction + state.weapons.length) % state.weapons.length
    })),
  reloadWeapon: () =>
    set((state) => {
      const weapons = [...state.weapons];
      const weapon = weapons[state.weaponIndex] ?? weapons[0];
      if (!weapon || weapon.ammoReserve <= 0 || weapon.ammoInMag === weapon.magazineSize || weapon.reloadingUntil > now()) {
        return state;
      }
      weapons[state.weaponIndex] = {
        ...weapon,
        reloadingUntil: now() + weapon.reloadMs
      };
      return { weapons };
    }),
  tickWeapon: (timeMs) =>
    set((state) => {
      const weapons = state.weapons.map((weapon) => {
        if (weapon.reloadingUntil === 0 || weapon.reloadingUntil > timeMs) {
          return weapon;
        }
        const needed = weapon.magazineSize - weapon.ammoInMag;
        const loaded = Math.min(needed, weapon.ammoReserve);
        return {
          ...weapon,
          ammoInMag: weapon.ammoInMag + loaded,
          ammoReserve: weapon.ammoReserve - loaded,
          reloadingUntil: 0
        };
      });
      return { weapons };
    }),
  fireWeapon: (origin, direction) => {
    const state = get();
    const currentTime = now();
    const weapon = state.weapons[state.weaponIndex] ?? state.weapons[0];
    if (!weapon || state.paused || weapon.reloadingUntil > currentTime || weapon.nextReadyAt > currentTime) {
      return { fired: false, hit: false, frequency: 0 };
    }
    if (weapon.ammoInMag <= 0) {
      get().reloadWeapon();
      return { fired: false, hit: false, frequency: 0 };
    }

    const normalizedDirection = normalize3(direction);
    const target = findTarget(origin, normalizedDirection, state.enemies, weapon.range);
    const particles = [
      ...state.particles,
      createParticle(origin, scale3(normalizedDirection, 18), 0.16, weapon.color, 0.045)
    ];
    const enemies = state.enemies.map((enemy) => {
      if (enemy.id !== target?.id) {
        return enemy;
      }
      const nextHealth = enemy.health - weapon.damage;
      if (nextHealth > 0) {
        particles.push(createParticle(enemy.position, randomVelocity(1.5), 0.35, "#ffffff", 0.075));
        return {
          ...enemy,
          health: nextHealth
        };
      }
      particles.push(createParticle(enemy.position, [0, 3, 0], 0.6, "#fb7185", 0.16));
      return respawnEnemy(enemy.id);
    });

    const weapons = [...state.weapons];
    weapons[state.weaponIndex] = {
      ...weapon,
      ammoInMag: weapon.ammoInMag - 1,
      nextReadyAt: currentTime + weapon.fireRateMs
    };

    set({
      weapons,
      enemies,
      particles,
      kills: target && target.health <= weapon.damage ? state.kills + 1 : state.kills
    });

    return {
      fired: true,
      hit: Boolean(target),
      frequency: target ? 620 : 420
    };
  },
  tickEnemies: (delta) =>
    set((state) => {
      const playerPosition = tupleToVector(state.player.position);
      const currentTime = now();
      let shouldDamage = false;
      const enemies = state.enemies.map((enemy) => {
        const enemyPosition = tupleToVector(enemy.position);
        const toPlayer = {
          x: playerPosition.x - enemyPosition.x,
          y: 0,
          z: playerPosition.z - enemyPosition.z
        };
        const distance = Math.hypot(toPlayer.x, toPlayer.z);
        if (distance < 1.75) {
          shouldDamage = true;
          return enemy;
        }
        const step = Math.min(distance, enemy.speed * delta);
        const position: Vec3Tuple = [
          enemy.position[0] + (toPlayer.x / Math.max(distance, 0.001)) * step,
          enemy.position[1],
          enemy.position[2] + (toPlayer.z / Math.max(distance, 0.001)) * step
        ];
        return {
          ...enemy,
          position
        };
      });

      if (!shouldDamage || currentTime - state.lastEnemyHitAt < 700) {
        return { enemies };
      }

      const armorDamage = Math.min(state.player.armor, 8);
      const healthDamage = 12 - armorDamage;
      return {
        enemies,
        lastEnemyHitAt: currentTime,
        player: {
          ...state.player,
          armor: clamp(state.player.armor - armorDamage, 0, 100),
          health: clamp(state.player.health - healthDamage, 0, 100)
        }
      };
    }),
  tickParticles: (delta) =>
    set((state) => ({
      particles: state.particles
        .map((particle) => {
          const position: Vec3Tuple = [
            particle.position[0] + particle.velocity[0] * delta,
            particle.position[1] + particle.velocity[1] * delta,
            particle.position[2] + particle.velocity[2] * delta
          ];
          const velocity: Vec3Tuple = [
            particle.velocity[0] * 0.96,
            particle.velocity[1] * 0.96 - delta * 1.8,
            particle.velocity[2] * 0.96
          ];
          return {
            ...particle,
            life: particle.life - delta,
            position,
            velocity
          };
        })
        .filter((particle) => particle.life > 0)
    })),
  snapshot: () => {
    const state = get();
    const weapon = state.weapons[state.weaponIndex] ?? state.weapons[0];
    const enemies: EnemySnapshot[] = state.enemies.map((enemy) => ({
      id: enemy.id,
      health: enemy.health,
      position: tupleToVector(enemy.position)
    }));

    return {
      health: state.player.health,
      armor: state.player.armor,
      ammoInMag: weapon?.ammoInMag ?? 0,
      ammoReserve: weapon?.ammoReserve ?? 0,
      weaponIndex: state.weaponIndex,
      enemies
    };
  }
}));

export function getFilteredMove(frame: ControllerInputFrame): Vector2 {
  return applyVectorDeadZone(frame.move, frame.deadZone);
}

function createEnemies(): EnemyState[] {
  return [
    { id: "enemy-a", position: [-6, 1, -11], health: 100, maxHealth: 100, speed: 1.45 },
    { id: "enemy-b", position: [7, 1, -15], health: 100, maxHealth: 100, speed: 1.15 },
    { id: "enemy-c", position: [0, 1, -22], health: 130, maxHealth: 130, speed: 0.95 },
    { id: "enemy-d", position: [-10, 1, -24], health: 90, maxHealth: 90, speed: 1.65 }
  ];
}

function respawnEnemy(id: string): EnemyState {
  const angle = Math.random() * Math.PI * 2;
  const radius = 15 + Math.random() * 12;
  const maxHealth = 90 + Math.round(Math.random() * 50);
  return {
    id,
    position: [Math.cos(angle) * radius, 1, -8 + Math.sin(angle) * radius],
    health: maxHealth,
    maxHealth,
    speed: 0.9 + Math.random() * 0.9
  };
}

function findTarget(origin: Vec3Tuple, direction: Vec3Tuple, enemies: EnemyState[], range: number) {
  let best: EnemyState | null = null;
  let bestDistance = Infinity;

  for (const enemy of enemies) {
    const toEnemy = subtract3(enemy.position, origin);
    const projected = dot3(toEnemy, direction);
    if (projected < 0 || projected > range) {
      continue;
    }

    const closest = add3(origin, scale3(direction, projected));
    const distanceToRay = length3(subtract3(enemy.position, closest));
    if (distanceToRay < 0.95 && projected < bestDistance) {
      best = enemy;
      bestDistance = projected;
    }
  }

  return best;
}

function createParticle(position: Vec3Tuple, velocity: Vec3Tuple, life: number, color: string, size: number): ParticleState {
  return {
    id: `${now()}-${Math.random().toString(36).slice(2)}`,
    position,
    velocity,
    life,
    maxLife: life,
    color,
    size
  };
}

function randomVelocity(scale: number): Vec3Tuple {
  return [(Math.random() - 0.5) * scale, Math.random() * scale, (Math.random() - 0.5) * scale];
}

function tupleToVector(tuple: Vec3Tuple): Vector3 {
  return {
    x: tuple[0],
    y: tuple[1],
    z: tuple[2]
  };
}

function normalize3(vector: Vec3Tuple): Vec3Tuple {
  const length = length3(vector);
  if (length <= 0.0001) {
    return [0, 0, -1];
  }
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

function add3(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function subtract3(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(vector: Vec3Tuple, scale: number): Vec3Tuple {
  return [vector[0] * scale, vector[1] * scale, vector[2] * scale];
}

function dot3(a: Vec3Tuple, b: Vec3Tuple) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function length3(vector: Vec3Tuple) {
  return Math.hypot(vector[0], vector[1], vector[2]);
}
