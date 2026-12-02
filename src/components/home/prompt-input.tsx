"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUp, ChevronDown, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  getRandomPromptTemplate,
  promptTemplateCategories,
} from "@/components/home/prompt-template";
import { useCreateProject } from "@/features/projects/hooks/projects";
import { cn } from "@/lib/utils";

export function PromptInput() {
  const [prompt, setPrompt] = useState("");
  const [activeCategory, setActiveCategory] = useState(
    promptTemplateCategories[0].name,
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();
  const { mutate: createProject, isPending } = useCreateProject();

  const category =
    promptTemplateCategories.find((c) => c.name === activeCategory) ??
    promptTemplateCategories[0];

  function handleSubmit() {
    const submittedPrompt = prompt.trim();
    if (!submittedPrompt || isPending) return;

    createProject(submittedPrompt, {
      onSuccess: (project) => {
        router.push(`/projects/${project.id}`);
      },
      onError: (error) => {
        toast.error(error.message);
      },
    });
  }

  /**
   * Replace the textarea contents with a chosen template prompt and focus it.
   *
   * @param nextPrompt - The template prompt text to load into the input.
   */
  function applySuggestion(nextPrompt: string) {
    setPrompt(nextPrompt);
    textareaRef.current?.focus();
  }

  /** Load a random template prompt into the input ("Surprise me"). */
  function shuffleSuggestions() {
    applySuggestion(getRandomPromptTemplate().prompt);
  }

  return (
    <div className="flex w-full flex-col gap-10">
      {/* Composer */}
      <div
        className={cn(
          "group/composer rounded-lg border border-input bg-card shadow-[0_1px_0_0_var(--border),0_12px_32px_-18px_color-mix(in_oklch,var(--foreground)_25%,transparent)] transition-colors",
          "focus-within:border-foreground/40",
        )}
      >
        <textarea
          ref={textareaRef}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="A habit tracker with streaks and a weekly heatmap…"
          rows={4}
          disabled={isPending}
          aria-label="Describe the app you want to build"
          className="block min-h-28 w-full resize-none bg-transparent px-4 pt-4 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground/70 disabled:opacity-60"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              handleSubmit();
            }
          }}
        />
        <div className="flex items-center justify-between gap-3 px-3 pb-3 pt-2">
          <Button
            variant="ghost"
            size="sm"
            className="rounded-md px-2 font-mono text-xs text-muted-foreground"
          >
            <span className="size-1.5 rounded-full bg-brand" />
            suddh0 max
            <ChevronDown className="size-3 opacity-60" />
          </Button>
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
              ↵ send · ⇧↵ new line
            </span>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!prompt.trim() || isPending}
              aria-label="Submit prompt"
              className="rounded-md bg-brand px-3 text-brand-foreground hover:bg-brand/90"
            >
              {isPending ? <Spinner className="size-4" /> : <ArrowUp />}
              Build
            </Button>
          </div>
        </div>
      </div>

      {/* Starting points */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border">
          <div
            role="tablist"
            aria-label="Template categories"
            className="-mb-px flex gap-5 overflow-x-auto"
          >
            {promptTemplateCategories.map((c) => {
              const isActive = c.name === activeCategory;
              return (
                <button
                  key={c.name}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(c.name)}
                  className={cn(
                    "shrink-0 border-b-2 pb-2.5 text-sm transition-colors",
                    isActive
                      ? "border-brand text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={shuffleSuggestions}
            className="mb-2.5 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-brand disabled:opacity-50"
          >
            <Shuffle className="size-3.5" />
            Surprise me
          </button>
        </div>

        <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
          {category.templates.map(({ label, icon: Icon, prompt: templatePrompt }) => {
            const isSelected = prompt === templatePrompt;
            return (
              <button
                key={label}
                type="button"
                disabled={isPending}
                onClick={() => applySuggestion(templatePrompt)}
                className={cn(
                  "group flex items-start gap-3 bg-card p-4 text-left transition-colors hover:bg-secondary disabled:opacity-60",
                  isSelected && "bg-secondary",
                )}
              >
                <Icon
                  className={cn(
                    "mt-0.5 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-brand",
                    isSelected && "text-brand",
                  )}
                />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-sm font-medium">{label}</span>
                  <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground first-letter:uppercase">
                    {templatePrompt.replace(/^Build an? /, "")}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
