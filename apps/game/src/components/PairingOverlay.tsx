import { QrCode, RefreshCw, Smartphone, WifiOff } from "lucide-react";
import { useGameStore } from "../stores/gameStore";

export function PairingOverlay() {
  const session = useGameStore((state) => state.session);
  const phase = useGameStore((state) => state.phase);
  const socketError = useGameStore((state) => state.socketError);
  const controllerConnected = useGameStore((state) => state.controllerConnected);

  if (controllerConnected) {
    return null;
  }

  return (
    <div className="overlay pairing-overlay">
      <div className="pairing-card">
        <div className="pairing-title">
          {phase === "error" ? <WifiOff size={24} /> : <QrCode size={24} />}
          <div>
            <h1>Pair iPhone Controller</h1>
            <p>{phase === "connecting" || phase === "reconnecting" ? "Connecting to session server" : "Scan to join this Mac session"}</p>
          </div>
        </div>

        {session ? (
          <>
            <div className="qr-frame">
              <img src={session.qrSvgUrl} alt="iPhone controller pairing QR code" />
            </div>
            <div className="session-strip">
              <Smartphone size={18} />
              <span>{session.sessionId}</span>
            </div>
          </>
        ) : (
          <div className="qr-placeholder">
            <RefreshCw size={32} />
          </div>
        )}

        {socketError ? <div className="error-pill">{socketError}</div> : null}
      </div>
    </div>
  );
}
