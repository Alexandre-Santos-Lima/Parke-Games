import { Boxes, Code2, Gamepad2, Globe, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { gameOrigin, type OriginKind } from "@/lib/games/origin";

const ICONS: Record<OriginKind, LucideIcon> = {
  pygame: Code2,
  html5: Boxes,
  makecode: Gamepad2,
  microstudio: Globe,
  itch: Globe,
  web: Globe,
};

export function OriginBadge({
  type,
  embedUrl,
  className,
}: {
  type: string;
  embedUrl?: string | null;
  className?: string;
}) {
  const { kind, label } = gameOrigin(type, embedUrl);
  const Icon = ICONS[kind];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-xs font-medium text-white ring-1 ring-white/15 backdrop-blur-sm",
        className,
      )}
    >
      <Icon className="size-3" />
      {label}
    </span>
  );
}
