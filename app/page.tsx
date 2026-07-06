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
        <div className="mb-8 mt-2 sm:mb-10 sm:mt-4">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            Jogue direto no{" "}
            <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-sky-400 bg-clip-text text-transparent">
              navegador
            </span>
          </h1>
          <p className="text-muted-foreground mt-3 max-w-xl text-sm sm:text-base">
            Uma coleção de games em Pygame, microStudio, MakeCode e mais.
            Escolha um e clique em Jogar — abre em uma nova aba.
          </p>
        </div>

        {games.length === 0 ? (
          <div className="glass flex flex-col items-center justify-center gap-3 rounded-2xl py-24 text-center">
            <div className="bg-primary/15 text-primary grid size-14 place-items-center rounded-full ring-1 ring-white/10">
              <Gamepad2 className="size-7" />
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
