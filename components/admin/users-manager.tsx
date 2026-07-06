"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { UserDialog, type AdminUser } from "@/components/admin/user-dialog";

export function UsersManager({
  users,
  currentUserId,
}: {
  users: AdminUser[];
  currentUserId: string;
}) {
  const [dialog, setDialog] = useState<{
    open: boolean;
    user: AdminUser | null;
  }>({ open: false, user: null });

  return (
    <>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Usuários
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Quem pode acessar o painel de administração.
          </p>
        </div>
        <Button
          onClick={() => setDialog({ open: true, user: null })}
          className="w-full sm:w-auto"
        >
          <Plus className="size-4" />
          Adicionar usuário
        </Button>
      </div>

      <ul className="glass divide-y divide-white/10 overflow-hidden rounded-2xl">
        {users.map((u) => (
          <UserRow
            key={u.id}
            user={u}
            isSelf={u.id === currentUserId}
            onEdit={() => setDialog({ open: true, user: u })}
          />
        ))}
      </ul>

      <UserDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        user={dialog.user}
      />
    </>
  );
}

function UserRow({
  user,
  isSelf,
  onEdit,
}: {
  user: AdminUser;
  isSelf: boolean;
  onEdit: () => void;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function onDelete() {
    if (!confirm(`Remover "${user.email}"?`)) return;
    setDeleting(true);
    try {
      const { error } = await authClient.admin.removeUser({ userId: user.id });
      if (error) throw new Error(error.message || "Falha ao remover");
      toast.success("Usuário removido");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro inesperado");
      setDeleting(false);
    }
  }

  return (
    <li className="hover:bg-white/[0.03] flex items-center gap-4 p-4 transition-colors">
      <span className="bg-primary/15 text-primary grid size-10 shrink-0 place-items-center rounded-full ring-1 ring-white/10">
        <UserRound className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-medium">
          {user.name}
          {isSelf && (
            <span className="bg-primary/20 text-primary rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
              você
            </span>
          )}
        </p>
        <p className="text-muted-foreground truncate text-sm">{user.email}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        onClick={onEdit}
        aria-label={`Editar ${user.email}`}
        className="text-muted-foreground hover:text-foreground"
      >
        <Pencil className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={onDelete}
        disabled={deleting || isSelf}
        aria-label={`Remover ${user.email}`}
        className="text-muted-foreground hover:text-destructive disabled:opacity-30"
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
