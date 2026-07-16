import Image from "next/image";
import { prisma } from "@/lib/db";
import { playUrl } from "@/lib/games/urls";
import { SiteHeader } from "@/components/site-header";
import { GameCard } from "@/components/game-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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
      multiplayer: true,
    },
  });
  const games = rows.map((g) => ({ ...g, playUrl: playUrl(g.id, g.entry) }));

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
          <div className="glass flex flex-col items-center justify-center gap-4 rounded-2xl py-24 text-center">
            <Image
              src="/brand/icon-192.png"
              alt="Parke Games"
              width={192}
              height={192}
              className="size-20 rounded-2xl ring-1 ring-white/10"
            />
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
