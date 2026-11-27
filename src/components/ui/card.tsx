import clsx from "clsx";
import type { HTMLAttributes, ReactNode } from "react";

type Padding = "sm" | "md" | "lg";

const PADDING: Record<Padding, string> = {
  sm: "px-[18px] py-4 rounded-3xl",
  md: "px-5 py-[18px] rounded-3xl",
  lg: "px-5 py-6 rounded-[28px]",
};

interface CardProps extends HTMLAttributes<HTMLElement> {
  padding?: Padding;
  as?: "section" | "div";
}

export function Card({ padding = "md", as: Tag = "section", className, ...props }: CardProps) {
  return <Tag className={clsx("bg-surface", PADDING[padding], className)} {...props} />;
}

interface CardHeaderProps {
  title: string;
  action?: ReactNode;
  id?: string;
}

/** Tiêu đề viết hoa nhỏ ở đầu mỗi card, có thể kèm một nút bên phải. */
export function CardHeader({ title, action, id }: CardHeaderProps) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <h2 id={id} className="text-xs font-extrabold tracking-[0.08em] text-ink-muted uppercase">
        {title}
      </h2>
      {action}
    </div>
  );
}
