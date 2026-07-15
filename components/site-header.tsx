import Link from "next/link";
import Image from "next/image";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SiteHeader({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[oklch(0.18_0.03_285/0.55)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="Parke Games — página inicial"
          className="flex min-w-0 shrink-0 items-center"
        >
          <Image
            src="/brand/logo.png"
            alt="Parke Games"
            width={960}
            height={523}
            priority
            className="h-9 w-auto rounded-lg ring-1 ring-white/15 sm:h-10"
          />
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
