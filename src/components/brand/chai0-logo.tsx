import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function Chai0Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Sparkles aria-hidden="true" className="size-4" />
      </span>
      <span>suddh0</span>
    </span>
  );
}
