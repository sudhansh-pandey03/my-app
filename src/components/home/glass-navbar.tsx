"use client";

import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Chai0Logo } from "@/components/brand/chai0-logo";
import { Button } from "@/components/ui/button";

/** Top bar for the dashboard: wordmark on the left, theme + account on the right. */
export function GlassNavbar() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/90 backdrop-blur-sm">
      <nav className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center" aria-label="suddh0 home">
          <Chai0Logo />
        </Link>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-md text-muted-foreground"
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <SunIcon className="hidden dark:block" />
            <MoonIcon className="dark:hidden" />
          </Button>
          <UserButton />
        </div>
      </nav>
    </header>
  );
}
