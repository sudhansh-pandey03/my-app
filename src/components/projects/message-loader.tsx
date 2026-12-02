"use client";

import { Chai0Mark } from "@/components/brand/chai0-logo";
import { useEffect, useState } from "react";

const loadingMessages = [
  "Reading your request",
  "Sketching the layout",
  "Writing components",
  "Wiring up state",
  "Starting the sandbox",
  "Polishing the details",
];

/**
 * Cycles through playful status phrases with a shimmer animation.
 *
 * Advances to the next message every 2 seconds, looping back to the start.
 */
function ShimmerMessages() {
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentMessageIndex((prevIndex) => (prevIndex + 1) % loadingMessages.length);
    }, 2600);

    return () => clearInterval(interval);
  }, []);

  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((dot) => (
          <span
            key={dot}
            className="size-1.5 animate-bounce rounded-full bg-brand"
            style={{ animationDelay: `${dot * 140}ms` }}
          />
        ))}
      </span>
      {loadingMessages[currentMessageIndex]}…
    </span>
  );
}

/**
 * Placeholder assistant message shown while a response is being generated.
 *
 * Mirrors the assistant message layout (chai0 mark + content) but renders
 * rotating {@link ShimmerMessages} instead of real content.
 */
export default function MessageLoading() {
  return (
    <div className="group flex flex-col px-3 pb-5">
      <div className="mb-2 flex items-center gap-2">
        <Chai0Mark className="size-6" />
        <span className="text-sm font-medium">suddh0</span>
      </div>
      <div className="flex flex-col gap-y-4 pl-8">
        <ShimmerMessages />
      </div>
    </div>
  );
}
