import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** The brand mark on its own (no wordmark), used in chat messages and headers. */
export function Chai0Mark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex aspect-square size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground",
        className
      )}
    >
      <Sparkles aria-hidden="true" className="size-4" />
    </span>
  );
}

export function Chai0Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <Chai0Mark />
      <span>suddh0</span>
    </span>
  );
}
