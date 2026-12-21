import { cn } from "@/lib/utils";
import { CornerTicks } from "@/components/ui/corner-ticks";

/**
 * The single "no image" surface used across the site: a flat themed
 * block with a hairline edge, four registration marks and one quiet
 * label. No icon, no illustration.
 */
export function ImagePlaceholder({
  className,
  text = "Нет изображения",
  label,
}: {
  className?: string;
  text?: string;
  label?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label ?? text}
      className={cn(
        "relative flex h-full w-full items-center justify-center overflow-hidden bg-(--bg-disabled)",
        "shadow-[inset_0_0_0_1px_var(--outline)]",
        className,
      )}
    >
      <CornerTicks />
      <span className="px-3 text-center text-body-5 uppercase tracking-[0.18em] text-(--on-bg-low)">
        {text}
      </span>
    </div>
  );
}
