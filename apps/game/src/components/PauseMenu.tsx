import { Play, RotateCcw } from "lucide-react";
import { useGameStore } from "../stores/gameStore";

export function PauseMenu() {
  const paused = useGameStore((state) => state.paused);
  const health = useGameStore((state) => state.player.health);
  const setPaused = useGameStore((state) => state.setPaused);

  if (!paused && health > 0) {
    return null;
  }

  return (
    <div className="overlay pause-overlay">
      <div className="pause-panel">
        <h2>{health <= 0 ? "Mission Failed" : "Paused"}</h2>
        <button type="button" onClick={() => setPaused(false)} disabled={health <= 0}>
          <Play size={18} />
          Resume
        </button>
        <button type="button" onClick={() => window.location.reload()}>
          <RotateCcw size={18} />
          Restart
        </button>
      </div>
    </div>
  );
}
