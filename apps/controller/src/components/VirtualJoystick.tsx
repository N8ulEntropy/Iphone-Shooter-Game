import { useRef, useState, type PointerEvent } from "react";
import { clamp } from "@iphone-shooter/shared";
import type { Vector2 } from "@iphone-shooter/types";

interface VirtualJoystickProps {
  onMove: (move: Vector2) => void;
}

export function VirtualJoystick({ onMove }: VirtualJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointer = useRef<number | null>(null);
  const [thumb, setThumb] = useState({ x: 0, y: 0 });

  const update = (event: PointerEvent<HTMLDivElement>) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    const radius = rect.width / 2;
    const dx = event.clientX - (rect.left + radius);
    const dy = event.clientY - (rect.top + radius);
    const length = Math.max(1, Math.hypot(dx, dy));
    const limited = Math.min(length, radius * 0.72);
    const x = (dx / length) * limited;
    const y = (dy / length) * limited;
    setThumb({ x, y });
    onMove({
      x: clamp(x / (radius * 0.72), -1, 1),
      y: clamp(-y / (radius * 0.72), -1, 1)
    });
  };

  const release = () => {
    activePointer.current = null;
    setThumb({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
  };

  return (
    <div
      ref={padRef}
      className="joystick"
      onPointerDown={(event) => {
        activePointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        update(event);
      }}
      onPointerMove={(event) => {
        if (activePointer.current === event.pointerId) {
          update(event);
        }
      }}
      onPointerUp={release}
      onPointerCancel={release}
      role="application"
      aria-label="Movement joystick"
    >
      <div className="joystick-ring" />
      <div className="joystick-thumb" style={{ transform: `translate(${thumb.x}px, ${thumb.y}px)` }} />
    </div>
  );
}
