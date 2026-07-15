import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export type BootstrapResult =
  | { status: "skipped"; reason: string }
  | { status: "exists"; email: string }
  | { status: "created"; email: string };

/**
 * Create the admin account declared in ADMIN_EMAIL / ADMIN_PASSWORD.
 *
 * Public sign-up is disabled (lib/auth/index.ts), so this is the only door for
 * the first account. It writes user + credential account directly, hashing the
 * password with Better Auth's own hasher so the login flow validates it.
 *
 * Idempotent: an existing account is never touched (password included).
 */
export async function ensureAdminUser(): Promise<BootstrapResult> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "Admin";

  if (!email || !password) {
    return { status: "skipped", reason: "ADMIN_EMAIL/ADMIN_PASSWORD ausentes" };
  }
  if (password.length < 8) {
    return {
      status: "skipped",
      reason: "ADMIN_PASSWORD tem menos de 8 caracteres",
    };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { status: "exists", email };

  const ctx = await auth.$context;
  const hashed = await ctx.password.hash(password);

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email, name, emailVerified: true, role: "admin" },
    });
    await tx.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: hashed,
      },
    });
  });

  return { status: "created", email };
}
