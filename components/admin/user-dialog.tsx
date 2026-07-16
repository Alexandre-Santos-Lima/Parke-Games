"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  createdAt: string | Date;
};

export function UserDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  user: AdminUser | null; // null = create mode
}) {
  const router = useRouter();
  const isEdit = !!user;
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "");
    const email = String(fd.get("email") ?? "");
    const password = String(fd.get("password") ?? "");
    const role = fd.get("role") === "admin" ? "admin" : "user";

    setPending(true);
    try {
      if (isEdit) {
        const { error } = await authClient.admin.updateUser({
          userId: user.id,
          data: { name, email },
        });
        if (error) throw new Error(error.message || "Falha ao atualizar");
        if (role !== user.role) {
          const { error: rErr } = await authClient.admin.setRole({
            userId: user.id,
            role,
          });
          if (rErr) throw new Error(rErr.message || "Falha ao trocar o papel");
        }
        if (password.trim()) {
          const { error: pErr } = await authClient.admin.setUserPassword({
            userId: user.id,
            newPassword: password,
          });
          if (pErr) throw new Error(pErr.message || "Falha ao trocar a senha");
        }
        toast.success("Usuário atualizado");
      } else {
        const { error } = await authClient.admin.createUser({
          name,
          email,
          password,
          role,
        });
        if (error) throw new Error(error.message || "Falha ao criar usuário");
        toast.success("Usuário criado");
      }
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro inesperado");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong border-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Editar usuário" : "Novo usuário"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Atualize os dados. Deixe a senha em branco para mantê-la."
              : "Crie um novo acesso ao painel."}
          </DialogDescription>
        </DialogHeader>

        {/* key resets uncontrolled inputs whenever the target user changes */}
        <form
          key={user?.id ?? "new"}
          onSubmit={onSubmit}
          className="grid gap-4 py-2"
        >
          <div className="grid gap-2">
            <Label htmlFor="u-name">Nome</Label>
            <Input
              id="u-name"
              name="name"
              defaultValue={user?.name ?? ""}
              required
              maxLength={120}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="u-email">E-mail</Label>
            <Input
              id="u-email"
              name="email"
              type="email"
              defaultValue={user?.email ?? ""}
              required
              autoComplete="off"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="u-role">Tipo de acesso</Label>
            <select
              id="u-role"
              name="role"
              defaultValue={user?.role === "admin" ? "admin" : "user"}
              className="border-input bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <option value="user">Aluno (só os jogos dele)</option>
              <option value="admin">
                Professor (todos os jogos e acessos)
              </option>
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="u-pass">
              Senha{" "}
              {isEdit && (
                <span className="text-muted-foreground">(opcional)</span>
              )}
            </Label>
            <Input
              id="u-pass"
              name="password"
              type="password"
              required={!isEdit}
              minLength={8}
              autoComplete="new-password"
              placeholder={isEdit ? "••••••••" : "mínimo 8 caracteres"}
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : isEdit ? (
                <Save className="size-4" />
              ) : (
                <UserPlus className="size-4" />
              )}
              {isEdit ? "Salvar" : "Criar usuário"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
