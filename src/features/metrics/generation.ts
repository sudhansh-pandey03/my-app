import { prisma } from "@/lib/db";
import { GenerationStatus } from "@/generated/prisma/enums";

/**
 * Usage metrics for AI generations.
 *
 * Simple idea: when a user sends a prompt we save a row with the start time
 * (status RUNNING). When the Inngest job finishes we save the end time, the
 * duration and whether it worked (SUCCESS / FAILED). The /admin/stats page
 * then just counts and averages these rows.
 */

/** Called from the server action, right before the Inngest event is sent. */
export async function startGeneration(userId: string, projectId: string) {
  const generation = await prisma.generation.create({
    data: { userId, projectId },
    select: { id: true },
  });
  return generation.id;
}

/**
 * Called when the job ends. Only updates a row that is still RUNNING, so a
 * retry or the failure handler can't overwrite a result that was already saved.
 */
export async function finishGeneration(generationId: string, success: boolean) {
  const generation = await prisma.generation.findUnique({
    where: { id: generationId },
    select: { startedAt: true, status: true },
  });

  if (!generation || generation.status !== GenerationStatus.RUNNING) {
    return;
  }

  const completedAt = new Date();

  await prisma.generation.updateMany({
    where: { id: generationId, status: GenerationStatus.RUNNING },
    data: {
      status: success ? GenerationStatus.SUCCESS : GenerationStatus.FAILED,
      completedAt,
      durationMs: completedAt.getTime() - generation.startedAt.getTime(),
    },
  });
}
