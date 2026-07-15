import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Liveness + DB readiness. 503 when Postgres is unreachable. */
export async function GET() {
  const startedAt = performance.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({
      status: "healthy",
      database: {
        status: "healthy",
        latencyMs: Math.round(performance.now() - startedAt),
      },
      timestamp: new Date().toISOString(),
    });
  } catch {
    return Response.json(
      {
        status: "degraded",
        database: { status: "unhealthy" },
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
