"use client";

import { useState } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { ArrowUpIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useCreateMessage } from "@/features/messages/hooks/messages";
import { cn } from "@/lib/utils";

/** Maximum allowed length for a single message. */
const MAX_LENGTH = 1000;

/**
 * Auto-growing composer for sending a new message to a project.
 *
 * Validates that the message is non-empty and within {@link MAX_LENGTH},
 * sends it, clears the field on success, and reports outcomes via toasts.
 * Cmd/Ctrl+Enter submits.
 *
 * @param projectId - The project the message is sent to.
 */
export default function MessageForm({ projectId }: { projectId: string }) {
  const [content, setContent] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const { mutateAsync, isPending } = useCreateMessage(projectId);

  /**
   * Validate and send the current message, then reset the input on success.
   */
  async function onSubmit() {
    const trimmed = content.trim();

    if (!trimmed) {
      toast.error("Message description is required");
      return;
    }

    if (trimmed.length > MAX_LENGTH) {
      toast.error("Description is too long");
      return;
    }

    try {
      await mutateAsync(trimmed);
      setContent("");
      toast.success("Message sent successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to send message");
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
      className={cn(
        "relative rounded-lg border border-input bg-card px-3 pb-3 pt-0 transition-colors",
        isFocused && "border-foreground/40"
      )}
    >
      <TextareaAutosize
        value={content}
        onChange={(event) => setContent(event.target.value)}
        disabled={isPending}
        placeholder="Ask for a change…"
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        minRows={3}
        maxRows={8}
        className={cn(
          "w-full resize-none border-none bg-transparent pt-3 text-sm leading-relaxed outline-none placeholder:text-muted-foreground/70",
          isPending && "opacity-50"
        )}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void onSubmit();
          }
        }}
      />

      <div className="flex items-end justify-between gap-x-2 pt-2">
        <div className="font-mono text-[11px] text-muted-foreground">
          Ctrl/⌘ + ↵ to send
        </div>
        <Button
          className="size-8 rounded-md bg-brand text-brand-foreground hover:bg-brand/90"
          disabled={isPending || !content.trim()}
          type="submit"
        >
          {isPending ? <Spinner /> : <ArrowUpIcon className="size-4" />}
        </Button>
      </div>
    </form>
  );
}
