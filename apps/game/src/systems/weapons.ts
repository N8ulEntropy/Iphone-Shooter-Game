export interface WeaponDefinition {
  id: string;
  name: string;
  magazineSize: number;
  reserveAmmo: number;
  damage: number;
  fireRateMs: number;
  reloadMs: number;
  range: number;
  color: string;
}

export const WEAPONS: WeaponDefinition[] = [
  {
    id: "pulse-rifle",
    name: "Pulse Rifle",
    magazineSize: 32,
    reserveAmmo: 160,
    damage: 18,
    fireRateMs: 92,
    reloadMs: 1250,
    range: 70,
    color: "#5eead4"
  },
  {
    id: "rail-pistol",
    name: "Rail Pistol",
    magazineSize: 10,
    reserveAmmo: 60,
    damage: 42,
    fireRateMs: 260,
    reloadMs: 980,
    range: 95,
    color: "#f59e0b"
  },
  {
    id: "scatter",
    name: "Scatter",
    magazineSize: 6,
    reserveAmmo: 42,
    damage: 70,
    fireRateMs: 620,
    reloadMs: 1500,
    range: 28,
    color: "#fb7185"
  }
];
