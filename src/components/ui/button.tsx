import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";
import { TONE_SOFT, type Tone } from "./tones";

type Variant = "primary" | "outline" | "soft";
type Size = "sm" | "md" | "lg";

interface ButtonStyleOptions {
  variant?: Variant;
  size?: Size;
  tone?: Tone;
  block?: boolean;
  className?: string;
}

const SIZE: Record<Size, string> = {
  sm: "h-9 px-3 text-[13px] rounded-xl gap-1.5",
  md: "h-12 px-4 text-sm rounded-2xl gap-2",
  lg: "h-14 px-5 text-[15px] rounded-[18px] gap-2.5",
};

/** Dùng chung cho <button> và <Link> để nút trông giống nhau. */
export function buttonClasses({ variant = "primary", size = "md", tone = "lavender", block, className }: ButtonStyleOptions = {}) {
  return clsx(
    "inline-flex items-center justify-center font-extrabold transition-colors select-none",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lavender-600",
    "disabled:cursor-not-allowed disabled:opacity-50",
    SIZE[size],
    variant === "primary" && "bg-ink text-white hover:bg-[#3a3950]",
    variant === "outline" && "border-2 border-ink bg-transparent text-ink hover:bg-white",
    variant === "soft" && [TONE_SOFT[tone], "font-bold hover:brightness-[0.97]"],
    block && "w-full",
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Omit<ButtonStyleOptions, "className"> {}

export function Button({ variant, size, tone, block, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses({ variant, size, tone, block, className })} {...props} />;
}
