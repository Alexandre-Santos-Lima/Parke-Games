/**
 * Seed the single admin user via Better Auth (so the password is hashed the
 * same way the login flow expects). Run with: bun run db:seed
 */
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? "Admin";

  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`✓ Admin already exists: ${email}`);
    return;
  }

  await auth.api.signUpEmail({ body: { email, password, name } });
  console.log(`✓ Admin created: ${email}`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
