import { promises as fs } from "node:fs";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { toPygbag } from "@/lib/pygbag/adapt";

const TEMPLATE_PATH = path.join(
  process.cwd(),
  "lib",
  "pygbag",
  "template.html",
);
const GAMES_DIR = path.join(process.cwd(), "public", "games");

function escapeHtml(t: string) {
  return t.replace(
    /[<>&"]/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c,
  );
}

/**
 * Write the static Pygbag play bundle for a game to public/games/<id>/:
 *   - game.apk   : a zip with assets/main.py (the raw pygame source)
 *   - index.html : the pygbag runtime shell, title injected
 *
 * The Pygbag WASM runtime itself is loaded from the pygame-web CDN at play
 * time, so no per-game build step is needed — we just swap the code zip.
 */
export async function writeGameBundle(id: string, title: string, code: string) {
  const dir = path.join(GAMES_DIR, id);
  await fs.mkdir(dir, { recursive: true });

  // 1) game.apk — zip { assets/main.py }, adapted to run in the browser
  const apk = zipSync(
    { "assets/main.py": strToU8(toPygbag(code)) },
    { level: 6 },
  );
  await fs.writeFile(path.join(dir, "game.apk"), apk);

  // 2) index.html — template with the game title injected
  const template = await fs.readFile(TEMPLATE_PATH, "utf8");
  const html = template.split("__TITLE__").join(escapeHtml(title));
  await fs.writeFile(path.join(dir, "index.html"), html);
}

/**
 * Write a Pygbag bundle for a multi-file Pygame project. The whole project is
 * packed under assets/ (so relative paths like "assets/x.png" / "levels/y.json"
 * resolve against the working dir), and the entry stays assets/main.py.
 */
export async function writePygameProjectBundle(
  id: string,
  title: string,
  files: Record<string, Uint8Array>,
) {
  const dir = path.join(GAMES_DIR, id);
  await fs.mkdir(dir, { recursive: true });

  const zipInput: Record<string, Uint8Array> = {};
  for (const [rel, bytes] of Object.entries(files)) {
    zipInput[`assets/${rel}`] = bytes;
  }
  const apk = zipSync(zipInput, { level: 6 });
  await fs.writeFile(path.join(dir, "game.apk"), apk);

  const template = await fs.readFile(TEMPLATE_PATH, "utf8");
  const html = template.split("__TITLE__").join(escapeHtml(title));
  await fs.writeFile(path.join(dir, "index.html"), html);
}

/** Remove a game's play bundle from disk (best-effort). */
export async function removeGameBundle(id: string) {
  await fs.rm(path.join(GAMES_DIR, id), { recursive: true, force: true });
}
