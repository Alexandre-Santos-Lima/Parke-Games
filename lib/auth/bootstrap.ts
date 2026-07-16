import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export type BootstrapResult =
  | { status: "skipped"; reason: string }
  | { status: "exists"; email: string }
  | { status: "promoted"; email: string }
  | { status: "created"; email: string };

/**
 * Make sure the teacher account declared in ADMIN_EMAIL / ADMIN_PASSWORD exists
 * and holds the "admin" role.
 *
 * Public sign-up is disabled (lib/auth/index.ts), so this is the only door for
 * the first account. It writes user + credential account directly, hashing the
 * password with Better Auth's own hasher so the login flow validates it.
 *
 * The role check matters: the ownership migration demotes every pre-existing
 * account to "user" (they had all been created as admins by an old default), so
 * this is what hands the panel back to the teacher, and only to them.
 *
 * Idempotent: an existing account keeps its password untouched.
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
  if (existing) {
    if (existing.role !== "admin") {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: "admin" },
      });
      return { status: "promoted", email };
    }
    return { status: "exists", email };
  }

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
