import { ArrowUp, Bomb, ChevronDown, Pause, RefreshCw, SkipBack, SkipForward, Target, Wind } from "lucide-react";
import { ActionButton } from "./components/ActionButton";
import { PermissionGate } from "./components/PermissionGate";
import { SettingsDock } from "./components/SettingsDock";
import { StatusBar } from "./components/StatusBar";
import { TouchSurface } from "./components/TouchSurface";
import { VirtualJoystick } from "./components/VirtualJoystick";
import { useBattery } from "./hooks/useBattery";
import { useControllerModel } from "./hooks/useControllerModel";
import { useControllerSocket } from "./hooks/useControllerSocket";
import { useMotionInput } from "./hooks/useMotionInput";

export function App() {
  const model = useControllerModel();
  const batteryLevel = useBattery();
  const motion = useMotionInput();
  const socket = useControllerSocket({
    model,
    getMotion: motion.getMotion,
    batteryLevel
  });

  const calibrate = () => {
    motion.calibrate();
    model.pulseButton("calibrate", 120);
  };

  return (
    <main className="controller-shell">
      <StatusBar phase={socket.phase} quality={socket.quality} pingMs={socket.pingMs} batteryLevel={batteryLevel} sessionId={socket.sessionId} />

      <section className="control-field">
        <TouchSurface onLook={model.addLook} />
        <VirtualJoystick onMove={model.setMove} />

        <div className="weapon-switch">
          <ActionButton button="weaponPrev" label="Prev" icon={<SkipBack size={20} />} variant="utility" onChange={model.setButton} />
          <ActionButton button="weaponNext" label="Next" icon={<SkipForward size={20} />} variant="utility" onChange={model.setButton} />
        </div>

        <div className="action-cluster">
          <ActionButton button="grenade" label="Gren" icon={<Bomb size={22} />} variant="utility" onChange={model.setButton} />
          <ActionButton button="jump" label="Jump" icon={<ArrowUp size={23} />} onChange={model.setButton} />
          <ActionButton button="reload" label="RLD" icon={<RefreshCw size={22} />} onChange={model.setButton} />
          <ActionButton button="sprint" label="Run" icon={<Wind size={22} />} onChange={model.setButton} />
          <ActionButton button="shoot" label="Fire" icon={<Target size={30} />} variant="primary" onChange={model.setButton} />
          <ActionButton button="crouch" label="Low" icon={<ChevronDown size={22} />} onChange={model.setButton} />
        </div>

        <button type="button" className="pause-button" aria-label="Pause" title="Pause" onClick={() => model.pulseButton("pause", 120)}>
          <Pause size={21} />
        </button>

        <SettingsDock
          sensitivity={model.sensitivity}
          deadZone={model.deadZone}
          onSensitivity={model.setSensitivity}
          onDeadZone={model.setDeadZone}
          onCalibrate={calibrate}
        />
      </section>

      <PermissionGate permission={motion.permission} error={socket.error} onRequest={motion.requestPermission} />
    </main>
  );
}
