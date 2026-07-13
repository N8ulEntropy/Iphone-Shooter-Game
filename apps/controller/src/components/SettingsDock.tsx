import { Compass, SlidersHorizontal } from "lucide-react";

interface SettingsDockProps {
  sensitivity: number;
  deadZone: number;
  onSensitivity: (value: number) => void;
  onDeadZone: (value: number) => void;
  onCalibrate: () => void;
}

export function SettingsDock({ sensitivity, deadZone, onSensitivity, onDeadZone, onCalibrate }: SettingsDockProps) {
  return (
    <div className="settings-dock">
      <div className="settings-title">
        <SlidersHorizontal size={16} />
        <span>Profile</span>
      </div>
      <label>
        <span>Sens</span>
        <input type="range" min="0.2" max="3" step="0.05" value={sensitivity} onChange={(event) => onSensitivity(event.currentTarget.valueAsNumber)} />
      </label>
      <label>
        <span>Dead</span>
        <input type="range" min="0" max="0.45" step="0.01" value={deadZone} onChange={(event) => onDeadZone(event.currentTarget.valueAsNumber)} />
      </label>
      <button type="button" aria-label="Calibrate" title="Calibrate" onClick={onCalibrate}>
        <Compass size={18} />
      </button>
    </div>
  );
}
