import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getViewer } from "@/lib/auth/session";
import { UsersManager } from "@/components/admin/users-manager";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?redirect=/admin/users");
  // Managing accounts is the teacher's job. Better Auth also refuses the admin
  // endpoints for students, but never rely on the API alone to hide a page.
  if (!viewer.isAdmin) redirect("/admin");

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      _count: { select: { games: true } },
    },
  });

  return <UsersManager users={users} currentUserId={viewer.id} />;
}
