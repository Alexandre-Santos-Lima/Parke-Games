"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  OwnerPicker,
  type PickableUser,
} from "@/components/admin/owner-picker";
import type { GameCardData } from "@/components/game-card";

export type EditableGame = GameCardData & {
  code?: string | null;
  ownerId?: string | null;
  owner?: { name: string } | null;
};

/**
 * Fix a published game without recreating it. Everything is optional: leave a
 * field alone and it stays as is. New content rebuilds the playable bundle on
 * the same id, so the game URL never changes.
 */
export function EditGameDialog({
  game,
  open,
  onOpenChange,
  users,
}: {
  game: EditableGame | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Only passed for the teacher, who alone may reassign a game. */
  users?: PickableUser[];
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);

  if (!game) return null;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!game) return;
    setPending(true);
    try {
      const res = await fetch(`/api/games/${game.id}`, {
        method: "PATCH",
        body: new FormData(e.currentTarget),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error ?? "Falha ao salvar");

      toast.success("Jogo atualizado!");
      if (Array.isArray(json?.warnings)) {
        for (const w of json.warnings)
          toast.warning(String(w), { duration: 9000 });
      }
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setPending(false);
    }
  }

  const isPygame = game.type === "pygame";
  const isEmbed = game.type === "embed";
  const isHtml5 = game.type === "html5";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A side panel, not a centered modal: it spans the full viewport height,
          so the footer is pinned to the bottom edge of the screen and the Save
          button can never fall below the fold, on any monitor. */}
      <DialogContent
        showCloseButton={false}
        className="glass-strong fixed top-0 right-0 bottom-0 left-auto flex h-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 data-open:zoom-in-100 data-closed:zoom-out-100 data-open:slide-in-from-right data-closed:slide-out-to-right sm:max-w-lg"
      >
        {/* key resets the uncontrolled fields when another game is opened */}
        {/* flex-1 so the form fills the panel and the footer sits on the floor */}
        <form
          key={game.id}
          ref={formRef}
          onSubmit={onSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <DialogHeader className="shrink-0 border-b border-white/10 px-6 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle>Editar jogo</DialogTitle>
                <DialogDescription>
                  Mude só o que precisar. O que ficar em branco continua como
                  está.
                </DialogDescription>
              </div>
              <DialogClose
                render={<Button variant="ghost" size="icon-sm" type="button" />}
                aria-label="Fechar"
              >
                <X className="size-4" />
              </DialogClose>
            </div>
          </DialogHeader>

          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-6 pb-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="e-title">Nome do jogo</Label>
                <Input
                  id="e-title"
                  name="title"
                  defaultValue={game.title}
                  required
                  maxLength={120}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="e-author">Autor</Label>
                <Input
                  id="e-author"
                  name="author"
                  defaultValue={game.author}
                  required
                  maxLength={120}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="e-image">Trocar a capa (opcional)</Label>
              <Input
                id="e-image"
                name="image"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="file:text-foreground file:mr-3 file:cursor-pointer"
              />
            </div>

            {users && (
              <OwnerPicker
                users={users}
                defaultOwnerId={game.ownerId ?? null}
              />
            )}

            {isPygame && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="e-code">Código (main.py)</Label>
                  <Textarea
                    id="e-code"
                    name="code"
                    defaultValue={game.code ?? ""}
                    spellCheck={false}
                    placeholder={
                      game.code
                        ? undefined
                        : "Este jogo veio de um .zip. Envie um novo .zip abaixo para trocar o conteúdo."
                    }
                    className="h-52 resize-y font-mono text-xs leading-relaxed"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="e-zip">
                    Ou envie o projeto em .zip (substitui o código)
                  </Label>
                  <Input
                    id="e-zip"
                    name="projectZip"
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    className="file:text-foreground file:mr-3 file:cursor-pointer"
                  />
                </div>
              </>
            )}

            {isHtml5 && (
              <div className="grid gap-2">
                <Label htmlFor="e-zip5">Trocar o export HTML5 (.zip)</Label>
                <Input
                  id="e-zip5"
                  name="zip"
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  className="file:text-foreground file:mr-3 file:cursor-pointer"
                />
              </div>
            )}

            {isEmbed && (
              <>
                <div className="grid gap-2">
                  <Label htmlFor="e-url">Link do jogo</Label>
                  <Input
                    id="e-url"
                    name="url"
                    type="url"
                    inputMode="url"
                    defaultValue={game.embedUrl ?? ""}
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-white/10 bg-white/5 p-3">
                  <input
                    type="checkbox"
                    name="multiplayer"
                    defaultChecked={!!game.multiplayer}
                    className="accent-primary size-4"
                  />
                  <span className="text-sm font-medium">
                    Tem multiplayer (mostra &quot;Jogar com amigos&quot;)
                  </span>
                </label>
              </>
            )}
          </div>

          {/* Pinned to the bottom edge of the viewport, always in reach. */}
          <DialogFooter className="m-0 shrink-0 gap-2 rounded-none border-t border-white/10 bg-black/30 px-6 py-4">
            <DialogClose render={<Button variant="ghost" type="button" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
