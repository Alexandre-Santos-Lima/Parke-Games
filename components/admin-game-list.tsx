"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OriginBadge } from "@/components/origin-badge";
import type { GameCardData } from "@/components/game-card";

export function AdminGameList({ games }: { games: GameCardData[] }) {
  if (games.length === 0) {
    return (
      <div className="border-border/60 text-muted-foreground rounded-xl border border-dashed py-16 text-center">
        Nenhum jogo cadastrado. Clique em{" "}
        <span className="text-foreground font-medium">Adicionar Game</span>.
      </div>
    );
  }

  return (
    <ul className="divide-border/60 border-border/60 divide-y overflow-hidden rounded-xl border">
      {games.map((game) => (
        <GameRow key={game.id} game={game} />
      ))}
    </ul>
  );
}

function GameRow({ game }: { game: GameCardData }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function onDelete() {
    if (!confirm(`Excluir "${game.title}"?`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/games/${game.id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error ?? "Falha ao excluir");
      }
      toast.success("Jogo excluído");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro inesperado");
      setDeleting(false);
    }
  }

  return (
    <li className="bg-card hover:bg-muted/40 flex items-center gap-4 p-3 pr-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={game.imageUrl}
        alt={game.title}
        className="bg-muted size-14 shrink-0 rounded-md object-cover"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium" title={game.title}>
          {game.title}
        </p>
        <div className="mt-0.5 flex items-center gap-2">
          <p className="text-muted-foreground truncate text-sm">
            {game.author}
          </p>
          <OriginBadge
            type={game.type}
            embedUrl={game.embedUrl}
            className="shrink-0"
          />
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={
          <Link
            href={`/games/${game.id}/${game.entry}`}
            target="_blank"
            rel="noopener noreferrer"
          />
        }
      >
        <Play className="size-4" />
        Jogar
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDelete}
        disabled={deleting}
        aria-label={`Excluir ${game.title}`}
        className="text-muted-foreground hover:text-destructive"
      >
        {deleting ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Trash2 className="size-4" />
        )}
      </Button>
    </li>
  );
}
