import { cn } from "@/lib/utils";

/**
 * Quiet page backdrop: a faint dot grid that fades out toward the bottom,
 * like the margin of a notebook page.
 */
export function HomeBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-background", className)}
    >
      <div
        className="absolute inset-x-0 top-0 h-[640px] opacity-70 dark:opacity-50"
        style={{
          backgroundImage:
            "radial-gradient(color-mix(in oklch, var(--foreground) 14%, transparent) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "linear-gradient(to bottom, black 0%, transparent 100%)",
        }}
      />
    </div>
  );
}
