import { promises as fs } from "node:fs";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { toPygbag } from "@/lib/pygbag/adapt";
import { deletePrefix, putObjects } from "@/lib/storage";
import { gameKey } from "@/lib/games/urls";

// Baked into the image at build time (see Dockerfile) — not user data.
const TEMPLATE_PATH = path.join(
  process.cwd(),
  "lib",
  "pygbag",
  "template.html",
);

function escapeHtml(t: string) {
  return t.replace(
    /[<>&"]/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] ?? c,
  );
}

async function shellHtml(title: string): Promise<string> {
  const template = await fs.readFile(TEMPLATE_PATH, "utf8");
  return template.split("__TITLE__").join(escapeHtml(title));
}

/** Upload the pygbag shell + code zip that make a game playable. */
async function uploadBundle(id: string, title: string, apk: Uint8Array) {
  await putObjects([
    {
      key: gameKey(id, "game.apk"),
      body: apk,
      contentType: "application/octet-stream",
    },
    {
      key: gameKey(id, "index.html"),
      body: await shellHtml(title),
      contentType: "text/html; charset=utf-8",
    },
  ]);
}

/**
 * Write the Pygbag play bundle for a single-file game to storage:
 *   - game.apk   : a zip with assets/main.py (the raw pygame source)
 *   - index.html : the pygbag runtime shell, title injected
 *
 * The Pygbag WASM runtime itself is loaded from the pygame-web CDN at play
 * time, so no per-game build step is needed — we just swap the code zip.
 */
export async function writeGameBundle(id: string, title: string, code: string) {
  const apk = zipSync(
    { "assets/main.py": strToU8(toPygbag(code)) },
    { level: 6 },
  );
  await uploadBundle(id, title, apk);
}

/**
 * Same, for a multi-file Pygame project. The whole project is packed under
 * assets/ (so relative paths like "assets/x.png" / "levels/y.json" resolve
 * against the working dir), and the entry stays assets/main.py.
 */
export async function writePygameProjectBundle(
  id: string,
  title: string,
  files: Record<string, Uint8Array>,
) {
  const zipInput: Record<string, Uint8Array> = {};
  for (const [rel, bytes] of Object.entries(files)) {
    zipInput[`assets/${rel}`] = bytes;
  }
  await uploadBundle(id, title, zipSync(zipInput, { level: 6 }));
}

/** Remove a game's play bundle from storage (best-effort). */
export async function removeGameBundle(id: string) {
  await deletePrefix(`games/${id}/`).catch(() => {});
}
