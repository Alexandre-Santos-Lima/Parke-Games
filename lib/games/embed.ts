import { promises as fs } from "node:fs";
import path from "node:path";

const GAMES_DIR = path.join(process.cwd(), "public", "games");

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

function isMakeCode(url: string): boolean {
  try {
    return new URL(url).hostname.toLowerCase().endsWith("makecode.com");
  } catch {
    return false;
  }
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
  const dir = path.join(GAMES_DIR, id);
  await fs.mkdir(dir, { recursive: true });

  // 4:3 box that always fits the viewport, or full-bleed for generic sources.
  const iframeCss = isMakeCode(url)
    ? "width: min(100vw, 133.333vh); aspect-ratio: 4 / 3; max-height: 100vh;"
    : "width: 100%; height: 100%;";

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  html, body {
    margin: 0;
    height: 100%;
    background: #000;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  iframe { display: block; border: 0; ${iframeCss} }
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
  await fs.writeFile(path.join(dir, "index.html"), html);
  return "index.html";
}
