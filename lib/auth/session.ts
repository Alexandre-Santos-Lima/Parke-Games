import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export type Viewer = {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
};

/** The signed-in user, or null. Single source of truth for "who is asking". */
export async function getViewer(): Promise<Viewer | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = session.user as typeof session.user & { role?: string | null };
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    isAdmin: user.role === "admin",
  };
}

/**
 * Prisma `where` that scopes games to what this viewer may touch: the teacher
 * sees every game, a student only their own. Never let a student pass an empty
 * filter, or they would reach someone else's game.
 */
export function gameScope(viewer: Viewer): { ownerId?: string } {
  return viewer.isAdmin ? {} : { ownerId: viewer.id };
}
