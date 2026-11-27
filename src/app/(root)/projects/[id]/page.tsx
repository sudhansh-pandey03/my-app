"use client";

import { useParams } from "next/navigation";
import { useGetProjectById } from "@/features/projects/hooks/projects";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const { data: project, isLoading, isError } = useGetProjectById(id);

  if (isLoading) return <main className="p-8">Loading project…</main>;
  if (isError || !project) {
    return <main className="p-8">Could not load this project.</main>;
  }

  return (
    <main className="mx-auto w-full max-w-4xl p-8">
      <h1 className="text-2xl font-semibold">{project.name}</h1>
      <section className="mt-6 space-y-4" aria-label="Project conversation">
        {project.messages.map((message) => (
          <article key={message.id} className="rounded-lg border p-4">
            <p className="whitespace-pre-wrap">{message.content}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
