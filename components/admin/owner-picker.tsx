"use client";

import { useMemo, useState } from "react";
import { Check, Search, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type PickableUser = { id: string; name: string; email: string };

/**
 * Teacher-only: choose which account owns a game. The class is small, so the
 * list is filtered in memory instead of round-tripping a search endpoint.
 * The choice rides along the form in a hidden input.
 */
export function OwnerPicker({
  users,
  defaultOwnerId,
}: {
  users: PickableUser[];
  defaultOwnerId: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(defaultOwnerId);
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [users, query]);

  const current = users.find((u) => u.id === selected);

  return (
    <div className="grid gap-2">
      <Label htmlFor="owner-search">
        Dono do jogo{" "}
        <span className="text-muted-foreground font-normal">
          (aparece no painel dele)
        </span>
      </Label>

      {/* The value the API reads. "" clears the owner. */}
      <input type="hidden" name="ownerId" value={selected ?? ""} />

      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          id="owner-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome ou e-mail"
          className="pl-9"
          autoComplete="off"
        />
      </div>

      <p className="text-muted-foreground text-xs">
        Atual:{" "}
        <span className="text-foreground font-medium">
          {current ? `${current.name} (${current.email})` : "sem dono"}
        </span>
      </p>

      {/* Short on purpose: a tall inner scroller inside a scrolling dialog
          swallows the wheel and strands the footer. */}
      <ul className="max-h-32 divide-y divide-white/5 overflow-y-auto overscroll-contain rounded-lg border border-white/10 bg-white/[0.02]">
        <li>
          <Option
            active={selected === null}
            onClick={() => setSelected(null)}
            title="Sem dono"
            subtitle="Só você enxerga o jogo no painel"
          />
        </li>
        {matches.map((u) => (
          <li key={u.id}>
            <Option
              active={selected === u.id}
              onClick={() => setSelected(u.id)}
              title={u.name}
              subtitle={u.email}
            />
          </li>
        ))}
        {matches.length === 0 && (
          <li className="text-muted-foreground p-3 text-sm">
            Ninguém encontrado com “{query}”.
          </li>
        )}
      </ul>
    </div>
  );
}

function Option({
  active,
  onClick,
  title,
  subtitle,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 p-2.5 text-left transition-colors",
        active ? "bg-primary/15" : "hover:bg-white/5",
      )}
    >
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full",
          active ? "bg-primary text-primary-foreground" : "bg-white/10",
        )}
      >
        {active ? (
          <Check className="size-4" />
        ) : (
          <UserRound className="size-4" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="text-muted-foreground block truncate text-xs">
          {subtitle}
        </span>
      </span>
    </button>
  );
}
