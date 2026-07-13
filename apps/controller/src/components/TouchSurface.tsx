import { useRef, useState } from "react";
import type { Vector2 } from "@iphone-shooter/types";

interface TouchSurfaceProps {
  onLook: (look: Vector2) => void;
}

export function TouchSurface({ onLook }: TouchSurfaceProps) {
  const pointerId = useRef<number | null>(null);
  const previous = useRef({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  return (
    <div
      className={active ? "look-surface is-active" : "look-surface"}
      role="application"
      aria-label="Camera look surface"
      onPointerDown={(event) => {
        pointerId.current = event.pointerId;
        previous.current = { x: event.clientX, y: event.clientY };
        setActive(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (pointerId.current !== event.pointerId) {
          return;
        }
        const dx = event.clientX - previous.current.x;
        const dy = event.clientY - previous.current.y;
        previous.current = { x: event.clientX, y: event.clientY };
        onLook({ x: dx / 16, y: dy / 16 });
      }}
      onPointerUp={() => {
        pointerId.current = null;
        setActive(false);
      }}
      onPointerCancel={() => {
        pointerId.current = null;
        setActive(false);
      }}
    >
      <div className="look-reticle" />
    </div>
  );
}
