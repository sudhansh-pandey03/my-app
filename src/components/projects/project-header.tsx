"use client";

import Link from "next/link";
import { ChevronDownIcon, ChevronLeftIcon, SunMoonIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Chai0Mark } from "@/components/brand/chai0-logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { useGetProjectById } from "@/features/projects/hooks/projects";

/** Turn a kebab-case project slug (e.g. "sunny-otter") into a spaced name. */
function formatProjectName(name: string) {
  return name.replace(/-/g, " ");
}

/**
 * Header bar for the project workspace: project name inside a dropdown with a
 * link back to the dashboard and a light/dark/system theme picker.
 */
export default function ProjectHeader({ projectId }: { projectId: string }) {
  const { data: project, isPending } = useGetProjectById(projectId);
  const { setTheme, theme } = useTheme();

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b px-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="!pl-2 transition-opacity hover:bg-transparent hover:opacity-75 focus-visible:ring-0"
            />
          }
        >
          <Chai0Mark className="size-6" />
          <span className="text-sm font-medium capitalize">
            {isPending ? (
              <Spinner />
            ) : (
              formatProjectName(project?.name || "Untitled Project")
            )}
          </span>
          <ChevronDownIcon className="ml-1 size-3.5 text-muted-foreground" />
        </DropdownMenuTrigger>

        <DropdownMenuContent side="bottom" align="start">
          <DropdownMenuItem render={<Link href="/" />}>
            <ChevronLeftIcon className="size-4" />
            <span>Go to Dashboard</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="gap-2">
              <SunMoonIcon className="size-4 text-muted-foreground" />
              <span>Appearance</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent sideOffset={5}>
              <DropdownMenuRadioGroup
                value={theme}
                onValueChange={(value) => setTheme(String(value))}
              >
                <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
