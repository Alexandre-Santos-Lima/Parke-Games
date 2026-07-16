"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gamepad2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { LogoutButton } from "@/components/logout-button";

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  // Students never see the accounts area (the page and the API refuse them too).
  const links = [
    { href: "/admin", label: "Jogos", icon: Gamepad2 },
    ...(isAdmin
      ? [{ href: "/admin/users", label: "Usuários", icon: Users }]
      : []),
  ];

  return (
    <nav className="flex shrink-0 items-center gap-1">
      <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1 backdrop-blur">
        {links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5",
              )}
            >
              <Icon className="size-4" />
              <span className="hidden sm:inline">{label}</span>
            </Link>
          );
        })}
      </div>
      <LogoutButton />
    </nav>
  );
}
