/**
 * Runs once when the Next server starts (after the entrypoint applied the
 * migrations):
 *   1. makes sure the storage bucket exists and is publicly readable
 *   2. creates the admin declared in the stack env — there is no public
 *      sign-up, so this is how production gets its first login
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  // Dynamic imports: keep Prisma and the S3 client out of the edge/proxy bundle.
  const { ensureBucket } = await import("@/lib/storage");
  const { ensureAdminUser } = await import("@/lib/auth/bootstrap");

  try {
    await ensureBucket();
  } catch (err) {
    console.error("[storage] falha ao preparar o bucket:", err);
  }

  try {
    const result = await ensureAdminUser();
    switch (result.status) {
      case "created":
        console.log(`[bootstrap] admin criado: ${result.email}`);
        break;
      case "promoted":
        console.log(`[bootstrap] admin restaurado: ${result.email}`);
        break;
      case "exists":
        console.log(`[bootstrap] admin já existe: ${result.email}`);
        break;
      case "skipped":
        console.warn(`[bootstrap] admin não criado (${result.reason})`);
        break;
    }
  } catch (err) {
    // Never take the server down over this: the panel may already have users.
    console.error("[bootstrap] falha ao criar admin:", err);
  }
}
