import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createProject, deleteProject, getProjects, getProjectById, renameProject } from "../actions";


export type ActionError = {
    error: string;
};

function isActionError(value: unknown): value is ActionError {
    return (
        typeof value === "object" &&
        value !== null &&
        "error" in value &&
        typeof (value as ActionError).error === "string"
    );
}

async function unwrapActionResult<T>(result: T | { error: string }): Promise<T> {
    if (isActionError(result)) {
        throw new Error(result.error);
    }

    return result;
}

export const useCreateProject = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (value: string) =>
            unwrapActionResult(await createProject(value)),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["projects"] });
        }
    })
}

export const useGetProjects = () => {
    return useQuery({
        queryKey: ["projects"],
        queryFn: async () => unwrapActionResult(await getProjects()),
    })
}

export const useGetProjectById = (id: string) => {
    return useQuery({
        queryKey: ["project", id],
        queryFn: async () => unwrapActionResult(await getProjectById(id)),
    })
}

export const useRenameProject = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, name }: { id: string; name: string }) =>
            unwrapActionResult(await renameProject(id, name)),
        onSuccess: async ({ id }) => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["projects"] }),
                queryClient.invalidateQueries({ queryKey: ["project", id] }),
            ]);
        }
    })
}

export const useDeleteProject = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) =>
            unwrapActionResult(await deleteProject(id)),
        onSuccess: async ({ id }) => {
            queryClient.removeQueries({ queryKey: ["project", id] });
            await queryClient.invalidateQueries({ queryKey: ["projects"] });
        }
    })
}
