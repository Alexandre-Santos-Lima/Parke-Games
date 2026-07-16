"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Pencil, Play, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OriginBadge } from "@/components/origin-badge";
import {
  EditGameDialog,
  type EditableGame,
} from "@/components/edit-game-dialog";
import type { PickableUser } from "@/components/admin/owner-picker";

export function AdminGameList({
  games,
  showOwner = false,
  users,
}: {
  games: EditableGame[];
  showOwner?: boolean;
  /** Only the teacher gets this, enabling the "give to a student" picker. */
  users?: PickableUser[];
}) {
  const [editing, setEditing] = useState<EditableGame | null>(null);

  if (games.length === 0) {
    return (
      <div className="border-border/60 text-muted-foreground rounded-xl border border-dashed py-16 text-center">
        Nenhum jogo ainda. Clique em{" "}
        <span className="text-foreground font-medium">Novo jogo</span> para
        publicar o primeiro.
      </div>
    );
  }

  return (
    <>
      <ul className="glass divide-y divide-white/10 overflow-hidden rounded-2xl">
        {games.map((game) => (
          <GameRow
            key={game.id}
            game={game}
            showOwner={showOwner}
            onEdit={() => setEditing(game)}
          />
        ))}
      </ul>

      <EditGameDialog
        game={editing}
        open={!!editing}
        onOpenChange={(v) => !v && setEditing(null)}
        users={users}
      />
    </>
  );
}

function GameRow({
  game,
  showOwner,
  onEdit,
}: {
  game: EditableGame;
  showOwner: boolean;
  onEdit: () => void;
}) {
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
    <li className="hover:bg-white/[0.03] flex items-center gap-3 p-3 pr-3 transition-colors sm:gap-4 sm:pr-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={game.imageUrl}
        alt={game.title}
        className="bg-muted size-12 shrink-0 rounded-md object-cover sm:size-14"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium" title={game.title}>
          {game.title}
        </p>
        <div className="mt-0.5 flex items-center gap-2">
          <p className="text-muted-foreground truncate text-sm">
            {showOwner && game.owner?.name
              ? `${game.author} · ${game.owner.name}`
              : game.author}
          </p>
          <OriginBadge
            type={game.type}
            embedUrl={game.embedUrl}
            className="shrink-0"
          />
          {game.multiplayer && (
            <span className="text-primary bg-primary/15 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase">
              <Users className="size-3" />
              multi
            </span>
          )}
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        className="shrink-0"
        render={
          <Link href={game.playUrl} target="_blank" rel="noopener noreferrer" />
        }
      >
        <Play className="size-4" />
        <span className="hidden sm:inline">Jogar</span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onEdit}
        aria-label={`Editar ${game.title}`}
        className="text-muted-foreground hover:text-foreground shrink-0"
      >
        <Pencil className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDelete}
        disabled={deleting}
        aria-label={`Excluir ${game.title}`}
        className="text-muted-foreground hover:text-destructive shrink-0"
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
