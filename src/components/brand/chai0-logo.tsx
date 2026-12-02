import { cn } from "@/lib/utils";

/**
 * The brand mark on its own (no wordmark), used in chat messages and headers.
 * A slashed zero — the "0" in suddh0 — set in an ink tile with a terracotta slash.
 */
export function Chai0Mark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex aspect-square size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground",
        className
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[62%]">
        <ellipse
          cx="12"
          cy="12"
          rx="6.25"
          ry="8.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
        />
        <path
          d="M8 18.5 16 5.5"
          stroke="var(--brand)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function Chai0Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Chai0Mark />
      <span className="font-heading text-xl leading-none tracking-tight">
        suddh<span className="text-brand">0</span>
      </span>
    </span>
  );
}
