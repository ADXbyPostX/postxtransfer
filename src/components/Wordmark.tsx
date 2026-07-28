import Image from "next/image";
import { cn } from "@/lib/cn";
import logo from "../../public/PostXTransfer_White.png";

/**
 * Official PostXTransfer wordmark (white variant, intrinsic 4632×595 ≈ 7.785:1).
 * Rendered dimensions are locked to that ratio — sizing via CSS classes
 * distorts the image against next/image's intrinsic attributes.
 * The outline strokes need ≥24px of height to stay legible.
 */
const SIZES = {
  md: { width: 187, height: 24 },
  lg: { width: 249, height: 32 },
} as const;

export function Wordmark({
  className = "",
  size = "md",
}: {
  className?: string;
  size?: keyof typeof SIZES;
}) {
  return (
    <Image
      src={logo}
      alt="PostX Transfer"
      priority
      quality={90}
      width={SIZES[size].width}
      height={SIZES[size].height}
      className={cn("shrink-0", className)}
    />
  );
}
