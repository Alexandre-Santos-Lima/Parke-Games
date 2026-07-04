import Link from "next/link";
import { Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SiteHeader({ right }: { right?: React.ReactNode }) {
  return (
    <header className="border-border/60 bg-background/80 sticky top-0 z-20 border-b backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="bg-primary text-primary-foreground grid size-9 place-items-center rounded-lg">
            <Gamepad2 className="size-5" />
          </span>
          <span className="text-lg tracking-tight">Pygame Runner</span>
        </Link>
        {right ?? (
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/admin" />}
          >
            Admin
          </Button>
        )}
      </div>
    </header>
  );
}
