import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SiteHeader } from "@/components/site-header";
import { AddGameDialog } from "@/components/add-game-dialog";
import { AdminGameList } from "@/components/admin-game-list";
import { LogoutButton } from "@/components/logout-button";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  // Real validation (middleware only checks cookie presence).
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?redirect=/admin");

  const games = await prisma.game.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      author: true,
      imageUrl: true,
      entry: true,
      type: true,
      embedUrl: true,
    },
  });

  return (
    <>
      <SiteHeader right={<LogoutButton />} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
            <p className="text-muted-foreground mt-1">
              Gerencie os jogos da plataforma.
            </p>
          </div>
          <AddGameDialog />
        </div>

        <AdminGameList games={games} />
      </main>
    </>
  );
}
