import { putObject } from "@/lib/storage";
import { gameKey } from "@/lib/games/urls";

function escapeHtml(t: string) {
  return t.replace(
    /[<>&"]/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c,
  );
}

/**
 * Normalize a game URL for embedding. MakeCode Arcade share links
 * (arcade.makecode.com/<shareid>) are turned into the simulator runner
 * (arcade.makecode.com/---run?id=<shareid>). Everything else is passed through
 * after validating it is an http(s) URL.
 */
export function resolveEmbedUrl(input: string): string {
  const raw = (input ?? "").trim();
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("URL inválida");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("A URL deve começar com http:// ou https://");
  }

  const host = u.hostname.toLowerCase();
  const isMakeCode = host === "makecode.com" || host.endsWith(".makecode.com");
  if (
    isMakeCode &&
    !u.pathname.includes("---run") &&
    !u.searchParams.has("id")
  ) {
    const shareId = u.pathname.split("/").filter(Boolean)[0];
    if (shareId) {
      return `https://arcade.makecode.com/---run?id=${encodeURIComponent(shareId)}`;
    }
  }
  return u.toString();
}

export function isMakeCode(url: string): boolean {
  try {
    return new URL(url).hostname.toLowerCase().endsWith("makecode.com");
  } catch {
    return false;
  }
}

/**
 * The MakeCode share id inside a game URL, either from `?id=<id>` (our resolved
 * `---run` link) or from the first path segment of a raw share link.
 */
export function makeCodeShareId(url: string): string | null {
  try {
    const u = new URL(url);
    if (!u.hostname.toLowerCase().endsWith("makecode.com")) return null;
    const fromQuery = u.searchParams.get("id");
    if (fromQuery) return fromQuery;
    const seg = u.pathname.split("/").filter(Boolean)[0];
    return seg && !seg.startsWith("---") ? seg : null;
  } catch {
    return null;
  }
}

/**
 * URL that opens a MakeCode multiplayer session hosting this game. The host
 * gets a 6-digit code; friends join at aka.ms/a9 (up to 4 players).
 * Returns null when the game is not a MakeCode share link.
 * See https://arcade.makecode.com/multiplayer
 */
export function multiplayerHostUrl(embedUrl: string | null): string | null {
  if (!embedUrl) return null;
  const id = makeCodeShareId(embedUrl);
  return id
    ? `https://arcade.makecode.com/--multiplayer?host=${encodeURIComponent(id)}`
    : null;
}

/**
 * Generate an index.html that embeds an external game URL in an iframe.
 *
 * MakeCode Arcade's ---run simulator scales to the iframe *width*, so a wide
 * viewport makes it overflow vertically and crop. We fix that by centering the
 * iframe inside a 4:3 box (the Arcade screen is 160×120) with black letterbox,
 * so the whole game is always visible. Other sources fill the viewport.
 */
export async function writeEmbedBundle(
  id: string,
  title: string,
  url: string,
): Promise<string> {
  // MakeCode: 4:3 framed box centered on cream. Generic sources: full-bleed
  // (they bring their own layout, and a frame could crop them).
  const makecode = isMakeCode(url);
  const iframeCss = makecode
    ? "width: min(94vw, 125vh); aspect-ratio: 4 / 3; max-height: 92vh; border-radius: 20px; border: 6px solid var(--kid-ink); box-shadow: 0 10px 0 0 var(--kid-ink); background: #000;"
    : "width: 100%; height: 100%; border: 0;";

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  :root { --kid-cream: #f7f1e3; --kid-ink: #2e2748; }
  html, body {
    margin: 0;
    height: 100%;
    background: ${makecode ? "var(--kid-cream)" : "#000"};
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  iframe { display: block; ${iframeCss} }
</style>
</head>
<body>
<iframe
  src="${escapeHtml(url)}"
  allowfullscreen
  allow="fullscreen; autoplay; gamepad; xr-spatial-tracking; accelerometer; gyroscope"
  sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-pointer-lock allow-modals"
></iframe>
</body>
</html>
`;
  await putObject(gameKey(id, "index.html"), html, "text/html; charset=utf-8");
  return "index.html";
}
