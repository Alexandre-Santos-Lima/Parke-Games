export type OriginKind =
  "pygame" | "html5" | "makecode" | "microstudio" | "itch" | "web";

export type GameOrigin = {
  kind: OriginKind;
  label: string;
};

/** Human-readable origin/badge for a game, derived from its type + embed URL. */
export function gameOrigin(type: string, embedUrl?: string | null): GameOrigin {
  if (type === "pygame") return { kind: "pygame", label: "Pygame" };
  if (type === "html5") return { kind: "html5", label: "HTML5" };

  // type === "embed": infer the source from the host.
  let host = "";
  try {
    host = new URL(embedUrl ?? "").hostname.toLowerCase();
  } catch {
    host = "";
  }
  if (host.endsWith("makecode.com"))
    return { kind: "makecode", label: "MakeCode" };
  if (host.endsWith("microstudio.io") || host.endsWith("microstudio.dev"))
    return { kind: "microstudio", label: "microStudio" };
  if (host.endsWith("itch.io")) return { kind: "itch", label: "itch.io" };
  return { kind: "web", label: "Web" };
}
