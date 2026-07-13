import { Activity, ShieldAlert } from "lucide-react";

interface PermissionGateProps {
  permission: "prompt" | "granted" | "denied" | "unsupported";
  error: string | null;
  onRequest: () => void;
}

export function PermissionGate({ permission, error, onRequest }: PermissionGateProps) {
  if (permission === "granted" && !error) {
    return null;
  }

  return (
    <div className="permission-gate">
      <div className="permission-panel">
        {permission === "denied" || error ? <ShieldAlert size={28} /> : <Activity size={28} />}
        <h1>{error ? "Pairing Error" : permission === "unsupported" ? "Motion Unavailable" : "Enable Motion"}</h1>
        <p>{error ?? (permission === "unsupported" ? "Touch controls remain active." : "Safari requires a tap before sensor input starts.")}</p>
        {permission === "prompt" ? (
          <button type="button" onClick={onRequest}>
            <Activity size={18} />
            Enable
          </button>
        ) : null}
      </div>
    </div>
  );
}
