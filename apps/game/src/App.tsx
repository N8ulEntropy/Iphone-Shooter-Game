import { GameCanvas } from "./components/GameCanvas";
import { HUD } from "./components/HUD";
import { PairingOverlay } from "./components/PairingOverlay";
import { PauseMenu } from "./components/PauseMenu";
import { useGameSocket } from "./hooks/useGameSocket";
import { useKeyboardFallback } from "./hooks/useKeyboardFallback";

export function App() {
  useGameSocket();
  useKeyboardFallback();

  return (
    <main className="game-shell">
      <GameCanvas />
      <HUD />
      <PairingOverlay />
      <PauseMenu />
    </main>
  );
}
