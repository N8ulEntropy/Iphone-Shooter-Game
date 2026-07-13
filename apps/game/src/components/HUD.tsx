import type { ReactNode } from "react";
import { Battery, Crosshair, HeartPulse, Radio, Shield, Wifi, Zap } from "lucide-react";
import { cx } from "@iphone-shooter/ui";
import { useGameStore } from "../stores/gameStore";

export function HUD() {
  const player = useGameStore((state) => state.player);
  const weapons = useGameStore((state) => state.weapons);
  const weaponIndex = useGameStore((state) => state.weaponIndex);
  const kills = useGameStore((state) => state.kills);
  const linkPingMs = useGameStore((state) => state.linkPingMs);
  const controllerQuality = useGameStore((state) => state.controllerQuality);
  const controllerBattery = useGameStore((state) => state.controllerBattery);
  const controllerConnected = useGameStore((state) => state.controllerConnected);
  const weapon = weapons[weaponIndex] ?? weapons[0];
  const reloading = weapon ? weapon.reloadingUntil > Date.now() : false;

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="hud-cluster">
          <Metric icon={<HeartPulse size={18} />} label="HP" value={Math.round(player.health)} tone={player.health > 35 ? "mint" : "rose"} />
          <Metric icon={<Shield size={18} />} label="AR" value={Math.round(player.armor)} tone="amber" />
        </div>
        <div className="hud-cluster center">
          <div className="crosshair">
            <Crosshair size={28} />
          </div>
        </div>
        <div className="hud-cluster right">
          <Metric icon={<Wifi size={18} />} label="MS" value={linkPingMs ?? "--"} tone={controllerQuality === "poor" ? "rose" : "mint"} />
          <Metric icon={<Battery size={18} />} label="BAT" value={controllerBattery === null ? "--" : `${Math.round(controllerBattery * 100)}%`} tone="amber" />
          <div className={cx("quality-dot", controllerConnected && `quality-${controllerQuality}`)} />
        </div>
      </div>

      <div className="hud-bottom">
        <div className="weapon-panel">
          <div className="weapon-name">
            <Radio size={18} />
            <span>{weapon?.name ?? "No Weapon"}</span>
          </div>
          <div className="ammo">
            {reloading ? "RLD" : weapon?.ammoInMag ?? 0}
            <span>/ {weapon?.ammoReserve ?? 0}</span>
          </div>
        </div>
        <div className="kill-panel">
          <Zap size={18} />
          <span>{kills}</span>
        </div>
      </div>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  tone
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  tone: "mint" | "amber" | "rose";
}) {
  return (
    <div className={cx("metric", `metric-${tone}`)}>
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
