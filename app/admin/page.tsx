import { prisma } from "@/lib/db";
import { playUrl } from "@/lib/games/urls";
import { AddGameDialog } from "@/components/add-game-dialog";
import { AdminGameList } from "@/components/admin-game-list";

export const dynamic = "force-dynamic";

export default async function AdminGamesPage() {
  const rows = await prisma.game.findMany({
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
  const games = rows.map((g) => ({ ...g, playUrl: playUrl(g.id, g.entry) }));

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Games
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Gerencie os jogos da plataforma.
          </p>
        </div>
        <AddGameDialog />
      </div>
      <AdminGameList games={games} />
    </>
  );
}
