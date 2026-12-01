"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { RiDeleteBinLine, RiPencilLine } from "@remixicon/react";
import { toast } from "sonner";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useDeleteProject,
  useGetProjects,
  useRenameProject,
} from "@/features/projects/hooks/projects";
import { getProjectThumbnailUrl } from "../lib";
import { cn } from "@/lib/utils";

type Project = { id: string; name: string };

function ProjectCardSkeleton() {
  return (
    <Card className="overflow-hidden rounded-2xl border-border/60 bg-card/50 py-0 shadow-sm backdrop-blur-sm">
      <Skeleton className="aspect-square w-full rounded-none" />
      <CardHeader className="px-4 pb-4">
        <Skeleton className="h-4 w-2/3" />
      </CardHeader>
    </Card>
  );
}

function formatProjectName(name: string) {
  return name.replace(/-/g, " ");
}

function RenameProjectDialog({
  project,
  open,
  onOpenChange,
}: {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState(formatProjectName(project.name));
  const [wasOpen, setWasOpen] = useState(open);
  const renameProject = useRenameProject();

  // Reset the field to the current name each time the dialog opens.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setName(formatProjectName(project.name));
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    renameProject.mutate(
      { id: project.id, name: trimmed },
      {
        onSuccess: () => {
          toast.success("Project renamed");
          onOpenChange(false);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="grid gap-6">
          <DialogHeader>
            <DialogTitle>Rename project</DialogTitle>
            <DialogDescription>
              Give this project a name you&apos;ll recognize.
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={name}
            maxLength={60}
            aria-label="Project name"
            onChange={(event) => setName(event.target.value)}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || renameProject.isPending}
            >
              {renameProject.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteProjectDialog({
  project,
  open,
  onOpenChange,
}: {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const deleteProject = useDeleteProject();

  const handleDelete = () => {
    deleteProject.mutate(project.id, {
      onSuccess: () => {
        toast.success("Project deleted");
        onOpenChange(false);
      },
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this project?</AlertDialogTitle>
          <AlertDialogDescription>
            &ldquo;{formatProjectName(project.name)}&rdquo; and all of its
            messages and generated code will be permanently deleted. This
            can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteProject.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteProject.isPending}
          >
            {deleteProject.isPending ? "Deleting..." : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ProjectCard({ project }: { project: Project }) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="group relative">
      <Link href={`/projects/${project.id}`} className="block">
        <Card
          className={cn(
            "overflow-hidden rounded-2xl border-border/60 bg-card/50 py-0 shadow-sm backdrop-blur-sm",
            "transition-colors group-hover:border-border group-hover:bg-card/80",
          )}
        >
          <img
            src={getProjectThumbnailUrl(project.id)}
            alt=""
            className="aspect-square w-full object-cover"
          />
          <CardHeader className="px-4 pb-4">
            <CardTitle className="truncate capitalize">
              {formatProjectName(project.name)}
            </CardTitle>
          </CardHeader>
        </Card>
      </Link>

      {/* Outside the Link so clicking these doesn't open the project. */}
      <div
        className={cn(
          "absolute top-2 right-2 flex gap-1 transition-opacity",
          "opacity-0 group-hover:opacity-100 focus-within:opacity-100",
          "[@media(hover:none)]:opacity-100",
        )}
      >
        <Button
          size="icon-sm"
          variant="secondary"
          className="shadow-sm backdrop-blur-sm"
          aria-label={`Rename ${formatProjectName(project.name)}`}
          onClick={() => setRenameOpen(true)}
        >
          <RiPencilLine />
        </Button>
        <Button
          size="icon-sm"
          variant="secondary"
          className="text-destructive shadow-sm backdrop-blur-sm hover:text-destructive"
          aria-label={`Delete ${formatProjectName(project.name)}`}
          onClick={() => setDeleteOpen(true)}
        >
          <RiDeleteBinLine />
        </Button>
      </div>

      <RenameProjectDialog
        project={project}
        open={renameOpen}
        onOpenChange={setRenameOpen}
      />
      <DeleteProjectDialog
        project={project}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </div>
  );
}

export function ProjectGrid() {
  const { data: projects, isLoading, isError } = useGetProjects();

  if (isError) {
    return null;
  }

  if (!isLoading && (!projects || projects.length === 0)) {
    return null;
  }

  return (
    <section className="w-full">
      <h2 className="mb-4 text-sm font-medium text-muted-foreground">
        Your projects
      </h2>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, index) => (
              <ProjectCardSkeleton key={index} />
            ))
          : projects?.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
      </div>
    </section>
  );
}
