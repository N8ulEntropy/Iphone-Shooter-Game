import type { PointerEvent, ReactNode } from "react";
import { cx } from "@iphone-shooter/ui";
import type { ControllerButton } from "@iphone-shooter/types";

interface ActionButtonProps {
  button: ControllerButton;
  label: string;
  icon: ReactNode;
  pressed?: boolean;
  variant?: "primary" | "secondary" | "utility";
  onChange: (button: ControllerButton, pressed: boolean) => void;
}

export function ActionButton({ button, label, icon, pressed = false, variant = "secondary", onChange }: ActionButtonProps) {
  const press = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    onChange(button, true);
  };

  const release = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    onChange(button, false);
  };

  return (
    <button
      type="button"
      className={cx("action-button", `action-${variant}`, pressed && "is-pressed")}
      aria-label={label}
      title={label}
      onPointerDown={press}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
