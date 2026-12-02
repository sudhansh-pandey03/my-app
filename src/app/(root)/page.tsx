import { GlassNavbar } from "@/components/home/glass-navbar";
import { HomeBackground } from "@/components/home/home-background";
import { PromptInput } from "@/components/home/prompt-input";
import { ProjectGrid } from "@/features/projects/components/project-grid";

/**
 * Home (dashboard) page.
 *
 * Renders the backdrop, the top bar, the main prompt composer for starting a
 * new build, and the user's existing projects.
 */
export default function Home() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col">
      <HomeBackground />
      <GlassNavbar />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-24 pt-14 sm:px-6 sm:pt-20">
        <section className="mx-auto flex w-full max-w-3xl flex-col gap-8">
          <div className="flex flex-col gap-3">
            <p className="label-mono">New project</p>
            <h1 className="font-heading text-4xl leading-[1.05] tracking-tight text-balance sm:text-6xl">
              Describe it in a sentence.{" "}
              <em className="text-brand">We&apos;ll build the rest.</em>
            </h1>
            <p className="max-w-xl text-sm text-muted-foreground sm:text-base">
              A working app with live preview and real code you can read,
              tweak, and take with you.
            </p>
          </div>
          <PromptInput />
        </section>

        <div className="mt-20 w-full">
          <ProjectGrid />
        </div>
      </main>
    </div>
  );
}
