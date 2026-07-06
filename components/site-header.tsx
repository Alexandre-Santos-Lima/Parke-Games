import Link from "next/link";
import { Gamepad2, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SiteHeader({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[oklch(0.18_0.03_285/0.55)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2.5 font-semibold"
        >
          <span className="from-primary grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br to-fuchsia-500 shadow-lg shadow-fuchsia-500/25 ring-1 ring-white/20">
            <Gamepad2 className="size-5 text-white" />
          </span>
          <span className="truncate text-base tracking-tight sm:text-lg">
            Parke <span className="text-muted-foreground">Games</span>
          </span>
        </Link>
        {right ?? (
          <Button
            size="sm"
            nativeButton={false}
            render={<Link href="/login" />}
            className="shrink-0 shadow-lg shadow-fuchsia-500/20"
          >
            <LogIn className="size-4" />
            Entrar
          </Button>
        )}
      </div>
    </header>
  );
}
