import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

const BASE =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-md font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40";

const SIZES: Record<Size, string> = {
  md: "min-h-11 px-4 text-sm",
  lg: "min-h-12 px-5 text-sm",
};

const VARIANTS: Record<Variant, string> = {
  // White on #e01626 is 4.9:1 — the accent is only ever a fill, never small text.
  primary:
    "bg-accent text-white shadow-[0_4px_16px_rgba(224,22,38,0.3)] hover:bg-accent-hover hover:shadow-[0_4px_24px_rgba(224,22,38,0.45)]",
  secondary:
    "border border-line-strong bg-raised text-fg hover:border-white/25 hover:bg-overlay",
  ghost: "text-muted hover:bg-raised hover:text-fg",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={cn(BASE, SIZES[size], VARIANTS[variant], className)}
      {...props}
    />
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return (
    <Link
      className={cn(BASE, SIZES[size], VARIANTS[variant], className)}
      {...props}
    />
  );
}
