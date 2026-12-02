"use client";

import { useState } from "react";
import Link from "next/link";
import { Code, CrownIcon, EyeIcon, MousePointerClick } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ProjectFragment } from "@/features/projects/fragment-types";
import ProjectHeader from "./project-header";
import MessageContainer from "./message-container";
import FragmentWeb from "./fragment-web";
import { FileExplorer } from "./file-explorer";

type TabValue = "preview" | "code";

/** Placeholder for the preview / code panes before a version is selected. */
function EmptyPane({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-sidebar/60 p-6 text-center">
      <div className="flex size-10 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground">
        <MousePointerClick className="size-4" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-heading text-xl tracking-tight">{title}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

/**
 * Project workspace: chat on the left, live preview / code explorer of the
 * active fragment on the right.
 */
export function ProjectView({ projectId }: { projectId: string }) {
  const [activeFragment, setActiveFragment] = useState<ProjectFragment | null>(
    null
  );
  const [tabState, setTabState] = useState<TabValue>("preview");

  return (
    <div className="h-screen">
      <ResizablePanelGroup orientation="horizontal">
        <ResizablePanel
          defaultSize={28}
          minSize={20}
          className="flex min-h-0 flex-col"
        >
          <ProjectHeader projectId={projectId} />
          <MessageContainer
            projectId={projectId}
            activeFragment={activeFragment}
            setActiveFragment={setActiveFragment}
          />
        </ResizablePanel>

        <ResizableHandle withHandle />

        <ResizablePanel defaultSize={72} minSize={45} className="min-w-0">
          <Tabs
            className="flex h-full flex-col"
            value={tabState}
            onValueChange={(value) => setTabState(value as TabValue)}
          >
            <div className="flex h-12 w-full items-center gap-x-2 border-b px-2">
              <TabsList className="h-8 rounded-md p-0.5">
                <TabsTrigger
                  value="preview"
                  className="flex items-center gap-x-2 rounded-[5px] px-3"
                >
                  <EyeIcon className="size-4" />
                  <span>Preview</span>
                </TabsTrigger>
                <TabsTrigger
                  value="code"
                  className="flex items-center gap-x-2 rounded-[5px] px-3"
                >
                  <Code className="size-4" />
                  <span>Code</span>
                </TabsTrigger>
              </TabsList>

              <div className="ml-auto flex items-center gap-x-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-md"
                  nativeButton={false}
                  render={<Link href="/" />}
                >
                  <CrownIcon className="size-4 text-brand" />
                  Upgrade
                </Button>
              </div>
            </div>

            <TabsContent
              value="preview"
              className="mt-0 min-h-0 flex-1 overflow-hidden"
            >
              {activeFragment ? (
                <FragmentWeb data={activeFragment} />
              ) : (
                <EmptyPane
                  title="Nothing to preview yet"
                  hint="Pick a version from the chat to see it running here."
                />
              )}
            </TabsContent>

            <TabsContent
              value="code"
              className="mt-0 min-h-0 flex-1 overflow-hidden"
            >
              {activeFragment?.files &&
              Object.keys(activeFragment.files).length > 0 ? (
                <FileExplorer files={activeFragment.files} />
              ) : (
                <EmptyPane
                  title="No code to show yet"
                  hint="Pick a version from the chat to browse its files."
                />
              )}
            </TabsContent>
          </Tabs>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
