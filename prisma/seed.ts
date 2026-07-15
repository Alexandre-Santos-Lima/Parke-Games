/**
 * Seed the admin declared in .env (ADMIN_EMAIL / ADMIN_PASSWORD).
 * Same code path production takes on boot — see instrumentation.ts.
 * Run with: bun run db:seed
 */
import { ensureAdminUser } from "@/lib/auth/bootstrap";
import { prisma } from "@/lib/db";

async function main() {
  const result = await ensureAdminUser();

  switch (result.status) {
    case "created":
      console.log(`✓ Admin criado: ${result.email}`);
      break;
    case "exists":
      console.log(`✓ Admin já existe: ${result.email}`);
      break;
    case "skipped":
      throw new Error(`Seed não executado — ${result.reason}`);
  }
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
