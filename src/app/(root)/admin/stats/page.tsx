import { notFound } from "next/navigation";
import { getCurrentUser } from "@/features/auth/actions";
import { getUsageStats } from "@/features/metrics/stats";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Admin-only usage stats: /admin/stats
 *
 * Only emails listed in the ADMIN_EMAILS env variable (comma-separated) can
 * see the stats. Signed-in non-admins see a short "Admins only" note with
 * their own email, so a typo in ADMIN_EMAILS is easy to spot.
 */

function isAdmin(email: string | null | undefined) {
  const admins = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return !!email && admins.includes(email.toLowerCase());
}

function formatSeconds(ms: number | null) {
  return ms === null ? "–" : `${(ms / 1000).toFixed(1)}s`;
}

export default async function AdminStatsPage() {
  const user = await getCurrentUser();

  if (!user) {
    notFound();
  }

  // Signed in but not an admin: say why, so a wrong ADMIN_EMAILS is easy to spot.
  // Only the user's own email is shown, never the admin list.
  if (!isAdmin(user.email)) {
    const configured = (process.env.ADMIN_EMAILS ?? "").trim().length > 0;
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="mb-4 text-2xl font-semibold">Admins only</h1>
        <p className="text-muted-foreground">
          You are signed in as <strong>{user.email ?? "(no email on this account)"}</strong>.{" "}
          {configured
            ? "This email is not in ADMIN_EMAILS."
            : "ADMIN_EMAILS is not set on this deployment. Add it in Vercel and redeploy."}
        </p>
      </main>
    );
  }

  const stats = await getUsageStats();

  const tiles = [
    { label: "Total users", value: stats.totalUsers, hint: "Signed up" },
    { label: "Active users", value: stats.activeUsers, hint: "Sent at least one prompt" },
    { label: "Projects", value: stats.totalProjects, hint: "Created" },
    { label: "Generations", value: stats.totalGenerations, hint: `${stats.generationsLast7Days} in the last 7 days` },
    {
      label: "Success rate",
      value: stats.successRate === null ? "–" : `${(stats.successRate * 100).toFixed(1)}%`,
      hint: `${stats.successCount} ok · ${stats.failedCount} failed · ${stats.runningCount} running`,
    },
    { label: "Avg generation time", value: formatSeconds(stats.avgMs), hint: "Successful runs only" },
    { label: "Median (p50)", value: formatSeconds(stats.p50Ms), hint: "Half of runs are faster" },
    { label: "p95", value: formatSeconds(stats.p95Ms), hint: "95% of runs are faster" },
  ];

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="mb-8 text-2xl font-semibold">Usage stats</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile) => (
          <Card key={tile.label}>
            <CardHeader>
              <CardDescription>{tile.label}</CardDescription>
              <CardTitle className="text-3xl tabular-nums">{tile.value}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">{tile.hint}</CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
