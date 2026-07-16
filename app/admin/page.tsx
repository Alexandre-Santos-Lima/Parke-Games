import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { gameScope, getViewer } from "@/lib/auth/session";
import { playUrl } from "@/lib/games/urls";
import { AddGameDialog } from "@/components/add-game-dialog";
import { AdminGameList } from "@/components/admin-game-list";

export const dynamic = "force-dynamic";

export default async function AdminGamesPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?redirect=/admin");

  // A student's panel only ever contains their own games.
  const rows = await prisma.game.findMany({
    where: gameScope(viewer),
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      author: true,
      imageUrl: true,
      entry: true,
      type: true,
      embedUrl: true,
      multiplayer: true,
      code: true,
      ownerId: true,
      owner: { select: { name: true } },
    },
  });
  const games = rows.map((g) => ({ ...g, playUrl: playUrl(g.id, g.entry) }));

  // Only the teacher can reassign a game, so only she gets the account list.
  const users = viewer.isAdmin
    ? await prisma.user.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, email: true },
      })
    : undefined;

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {viewer.isAdmin ? "Todos os jogos" : "Meus jogos"}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {viewer.isAdmin
              ? "Todos os jogos publicados na plataforma."
              : "Os jogos que você publicou. Só você pode editar ou apagar."}
          </p>
        </div>
        <AddGameDialog />
      </div>
      <AdminGameList games={games} showOwner={viewer.isAdmin} users={users} />
    </>
  );
}
