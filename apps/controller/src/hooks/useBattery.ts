import { useEffect, useState } from "react";

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
  addEventListener(type: "levelchange" | "chargingchange", listener: () => void): void;
  removeEventListener(type: "levelchange" | "chargingchange", listener: () => void): void;
}

export function useBattery() {
  const [level, setLevel] = useState<number | null>(null);

  useEffect(() => {
    let battery: BatteryManagerLike | null = null;
    let disposed = false;
    const navigatorWithBattery = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };

    const update = () => {
      if (!battery || disposed) {
        return;
      }
      setLevel(battery.level);
    };

    void navigatorWithBattery.getBattery?.().then((manager) => {
      if (disposed) {
        return;
      }
      battery = manager;
      update();
      manager.addEventListener("levelchange", update);
      manager.addEventListener("chargingchange", update);
    });

    return () => {
      disposed = true;
      battery?.removeEventListener("levelchange", update);
      battery?.removeEventListener("chargingchange", update);
    };
  }, []);

  return level;
}
