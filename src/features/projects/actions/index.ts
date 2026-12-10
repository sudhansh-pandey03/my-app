"use server";
import { getCurrentUser } from "@/features/auth/actions";
import { inngest } from "@/features/inngest/client";
import { MessageRole, MessageType } from "@/generated/prisma/client";
import { generateSlug } from "random-word-slugs";
import { prisma } from "@/lib/db";
import { finishGeneration, startGeneration } from "@/features/metrics/generation";


export const createProject = async (value: string) => {
    const user = await getCurrentUser();

    if (!user) {
        return {
            error: "Unauthorized",
        }
    }

    try {
        const project = await prisma.project.create({
            data: {
                name: generateSlug(2, { format: "kebab" }),
                userId: user.id,
                messages: {
                    create: {
                        content: value,
                        role: MessageRole.USER,
                        type: MessageType.RESULT,
                    }
                }
            }
        });

        // Metrics: save the start time of this generation (see features/metrics).
        const generationId = await startGeneration(user.id, project.id);

        try {
            await inngest.send({
                name:"code-agent/run",
                data:{
                    value,
                    projectId: project.id,
                    generationId,
                }
            })
        } catch (error) {
            // No job will run, so close the metrics row instead of leaving it RUNNING.
            if (generationId) await finishGeneration(generationId, false).catch((cleanupError) =>
              console.error("❌ Error closing generation metrics row:", cleanupError)
            );
            throw error;
        }

        return project;

    } catch (error) {
        console.error("❌ Error creating project:", error);
        // Show the real reason (e.g. a missing Inngest event key or a DB error)
        // so a broken deployment is easy to debug from the toast.
        const reason = error instanceof Error ? error.message : String(error);
        return {
            error: `Failed to create project: ${reason.slice(0, 300)}`,
        }
    }
}

export const getProjects = async () => {
    const user = await getCurrentUser();

    if (!user) {
        return {
            error: "Unauthorized",
        }
    }

    try {
        const projects = await prisma.project.findMany({
            where: {
                userId: user.id,
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        return projects;
    } catch (error) {
        console.error("❌ Error getting projects:", error);
        return {
            error: "Failed to get projects",
        }
    }
}

export const getProjectById = async (id: string) => {
    const user = await getCurrentUser();

    if (!user) {
        return {
            error: "Unauthorized",
        }
    }

    try {
        const project = await prisma.project.findUnique({
            where: {
                id,
                userId: user.id,
            },
            include: {
                messages: true,
            },
        });

        if (!project) {
            return {
                error: "Project not found",
            }
        }

        return project;
    } catch (error) {
        console.error("❌ Error getting project by id:", error);
        return {
            error: "Failed to get project by id",
        }
    }
}

const MAX_PROJECT_NAME_LENGTH = 60;

export const renameProject = async (id: string, name: string) => {
    const user = await getCurrentUser();

    if (!user) {
        return {
            error: "Unauthorized",
        }
    }

    const trimmed = name.trim();
    if (!trimmed) {
        return {
            error: "Project name can't be empty",
        }
    }
    if (trimmed.length > MAX_PROJECT_NAME_LENGTH) {
        return {
            error: `Project name must be at most ${MAX_PROJECT_NAME_LENGTH} characters`,
        }
    }

    try {
        // updateMany scopes the write to the current user's projects.
        const { count } = await prisma.project.updateMany({
            where: {
                id,
                userId: user.id,
            },
            data: {
                name: trimmed,
            },
        });

        if (count === 0) {
            return {
                error: "Project not found",
            }
        }

        return { id, name: trimmed };
    } catch (error) {
        console.error("❌ Error renaming project:", error);
        return {
            error: "Failed to rename project",
        }
    }
}

export const deleteProject = async (id: string) => {
    const user = await getCurrentUser();

    if (!user) {
        return {
            error: "Unauthorized",
        }
    }

    try {
        // Messages and fragments are removed by the schema's onDelete: Cascade.
        const { count } = await prisma.project.deleteMany({
            where: {
                id,
                userId: user.id,
            },
        });

        if (count === 0) {
            return {
                error: "Project not found",
            }
        }

        return { id };
    } catch (error) {
        console.error("❌ Error deleting project:", error);
        return {
            error: "Failed to delete project",
        }
    }
}
