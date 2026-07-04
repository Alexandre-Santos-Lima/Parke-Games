import { prisma } from "@/lib/db";
import { AddGameDialog } from "@/components/add-game-dialog";
import { AdminGameList } from "@/components/admin-game-list";

export const dynamic = "force-dynamic";

export default async function AdminGamesPage() {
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
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Games</h1>
          <p className="text-muted-foreground mt-1">
            Gerencie os jogos da plataforma.
          </p>
        </div>
        <AddGameDialog />
      </div>
      <AdminGameList games={games} />
    </>
  );
}
