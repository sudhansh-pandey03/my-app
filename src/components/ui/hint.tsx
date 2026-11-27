"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type HintProps = {
  /** The trigger element; rendered in place of the tooltip trigger. */
  children: React.ReactElement;
  text: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
};

/**
 * Shows a tooltip with `text` when hovering its child.
 *
 * Uses base-ui's `render` prop so the child element itself becomes the trigger
 * (the equivalent of Radix's `asChild`).
 */
export function Hint({ children, text, side = "top", align = "center" }: HintProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger render={children} />
        <TooltipContent side={side} align={align}>
          {text}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
