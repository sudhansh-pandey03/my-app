import { ProjectView } from "@/components/projects/project-view";

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const { id } = await params;

  return <ProjectView projectId={id} />;
}
