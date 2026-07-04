import { Gamepad2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { SiteHeader } from "@/components/site-header";
import { GameCard } from "@/components/game-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight">Games</h1>
          <p className="text-muted-foreground mt-1">
            Escolha um jogo e clique em Jogar — ele abre em uma nova aba.
          </p>
        </div>

        {games.length === 0 ? (
          <div className="border-border/60 flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-24 text-center">
            <div className="bg-muted grid size-14 place-items-center rounded-full">
              <Gamepad2 className="text-muted-foreground size-7" />
            </div>
            <p className="text-muted-foreground">
              Nenhum jogo ainda. Adicione o primeiro no painel de{" "}
              <span className="text-foreground font-medium">Admin</span>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {games.map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
