import Link from "next/link";
import { Play, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { OriginBadge } from "@/components/origin-badge";
import { multiplayerHostUrl } from "@/lib/games/embed";

export type GameCardData = {
  id: string;
  title: string;
  author: string;
  imageUrl: string;
  /** Absolute URL of the playable bundle in object storage. */
  playUrl: string;
  type: string;
  embedUrl: string | null;
  multiplayer?: boolean;
};

export function GameCard({ game }: { game: GameCardData }) {
  const coop = game.multiplayer ? multiplayerHostUrl(game.embedUrl) : null;

  return (
    <Card className="glass glass-hover group overflow-hidden border-0 pt-0 transition-transform duration-200 hover:-translate-y-1">
      <div className="bg-muted relative aspect-video overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={game.imageUrl}
          alt={game.title}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <OriginBadge
          type={game.type}
          embedUrl={game.embedUrl}
          className="absolute top-2 left-2"
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 px-5 pb-5">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold" title={game.title}>
            {game.title}
          </h3>
          <p className="text-muted-foreground mt-0.5 flex items-center gap-1 text-sm">
            <User className="size-3.5" />
            <span className="truncate">{game.author}</span>
          </p>
        </div>
        <div className="mt-auto grid gap-2">
          <Button
            className="w-full"
            nativeButton={false}
            render={
              <Link
                href={game.playUrl}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <Play className="size-4 fill-current" />
            Jogar
          </Button>
          {/* Opens a MakeCode session that hands out a join code for friends. */}
          {coop && (
            <Button
              variant="outline"
              className="w-full"
              nativeButton={false}
              render={
                <Link href={coop} target="_blank" rel="noopener noreferrer" />
              }
            >
              <Users className="size-4" />
              Jogar com amigos
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
