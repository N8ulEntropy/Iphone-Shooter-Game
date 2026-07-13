import { Battery, Radio, Wifi } from "lucide-react";
import { cx } from "@iphone-shooter/ui";
import type { ConnectionPhase, ConnectionQuality } from "@iphone-shooter/types";

interface StatusBarProps {
  phase: ConnectionPhase;
  quality: ConnectionQuality;
  pingMs: number | null;
  batteryLevel: number | null;
  sessionId: string;
}

export function StatusBar({ phase, quality, pingMs, batteryLevel, sessionId }: StatusBarProps) {
  return (
    <header className="status-bar">
      <div className="status-pill">
        <Radio size={17} />
        <span>{sessionId || "NO SESSION"}</span>
      </div>
      <div className="status-cluster">
        <div className={cx("status-pill", `quality-${quality}`)}>
          <Wifi size={17} />
          <span>{phase.toUpperCase()}</span>
        </div>
        <div className="status-pill">
          <span>{pingMs === null ? "--" : pingMs}</span>
          <small>MS</small>
        </div>
        <div className="status-pill">
          <Battery size={17} />
          <span>{batteryLevel === null ? "--" : `${Math.round(batteryLevel * 100)}%`}</span>
        </div>
      </div>
    </header>
  );
}
