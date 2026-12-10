import { prisma } from "@/lib/db";
import { GenerationStatus } from "@/generated/prisma/enums";

/**
 * All the numbers for the resume, in one place.
 *
 * - Counts come from simple prisma.count() calls.
 * - Timing uses one SQL query because Postgres can calculate the median (p50)
 *   and p95 for us with percentile_cont. Only successful runs are timed, so
 *   crashes don't pull the average down or up.
 */
export async function getUsageStats() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    activeUsers,
    totalProjects,
    totalGenerations,
    successCount,
    failedCount,
    generationsLast7Days,
    timing,
  ] = await Promise.all([
    prisma.user.count(),
    // "Active" = has sent at least one prompt.
    prisma.$queryRaw<{ count: number }[]>`
      SELECT COUNT(DISTINCT "userId")::int AS count FROM "Generation"
    `.then((rows) => rows[0]?.count ?? 0),
    prisma.project.count(),
    prisma.generation.count(),
    prisma.generation.count({ where: { status: GenerationStatus.SUCCESS } }),
    prisma.generation.count({ where: { status: GenerationStatus.FAILED } }),
    prisma.generation.count({ where: { startedAt: { gte: weekAgo } } }),
    prisma.$queryRaw<{ avg_ms: number | null; p50_ms: number | null; p95_ms: number | null }[]>`
      SELECT
        AVG("durationMs")::float AS avg_ms,
        percentile_cont(0.5)  WITHIN GROUP (ORDER BY "durationMs")::float AS p50_ms,
        percentile_cont(0.95) WITHIN GROUP (ORDER BY "durationMs")::float AS p95_ms
      FROM "Generation"
      WHERE status = 'SUCCESS' AND "durationMs" IS NOT NULL
    `,
  ]);

  const finished = successCount + failedCount;

  return {
    totalUsers,
    activeUsers,
    totalProjects,
    totalGenerations,
    generationsLast7Days,
    successCount,
    failedCount,
    runningCount: totalGenerations - finished,
    successRate: finished > 0 ? successCount / finished : null,
    avgMs: timing[0]?.avg_ms ?? null,
    p50Ms: timing[0]?.p50_ms ?? null,
    p95Ms: timing[0]?.p95_ms ?? null,
  };
}
