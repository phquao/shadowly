import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./icon";

type Size = "sm" | "md" | "lg";

const SIZE: Record<Size, { box: string; icon: number }> = {
  sm: { box: "size-9", icon: 15 },
  md: { box: "size-11", icon: 20 },
  lg: { box: "size-[52px]", icon: 18 },
};

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: IconName;
  /** Bắt buộc vì nút chỉ có icon */
  label: string;
  size?: Size;
  shape?: "rounded" | "circle";
  surface?: "white" | "canvas" | "lavender";
  iconStrokeWidth?: number;
}

const SURFACE = {
  white: "bg-surface text-ink hover:bg-lavender-50",
  canvas: "bg-canvas text-ink hover:bg-lavender-50",
  lavender: "bg-lavender-200 text-ink hover:bg-lavender-100",
};

export function IconButton({
  icon,
  label,
  size = "md",
  shape = "rounded",
  surface = "white",
  iconStrokeWidth,
  className,
  type = "button",
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={clsx(
        "inline-flex shrink-0 items-center justify-center transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600",
        "disabled:cursor-not-allowed disabled:opacity-40",
        SIZE[size].box,
        shape === "circle" ? "rounded-full" : "rounded-[14px]",
        SURFACE[surface],
        className,
      )}
      {...props}
    >
      <Icon name={icon} size={SIZE[size].icon} strokeWidth={iconStrokeWidth} />
    </button>
  );
}
