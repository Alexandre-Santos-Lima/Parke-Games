import { promises as fs } from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";

const GAMES_DIR = path.join(process.cwd(), "public", "games");

// Reject zip-slip / absolute paths.
function isSafeEntry(name: string): boolean {
  if (!name || name.startsWith("/") || name.startsWith("\\")) return false;
  if (/^[a-zA-Z]:/.test(name)) return false; // windows drive letter
  return !name.split(/[/\\]/).includes("..");
}

/**
 * Extract an HTML5 game export (e.g. microStudio "Export → HTML5", Godot web,
 * GDevelop, Construct...) into public/games/<id>/ and return the entry path
 * (relative to that folder) that the Play button should open.
 */
export async function writeHtml5Bundle(
  id: string,
  zip: Uint8Array,
): Promise<string> {
  const files = unzipSync(zip);
  const dir = path.join(GAMES_DIR, id);
  await fs.mkdir(dir, { recursive: true });

  const written: string[] = [];
  for (const [name, data] of Object.entries(files)) {
    if (name.endsWith("/")) continue; // directory marker
    if (!isSafeEntry(name)) continue; // skip unsafe entries
    const rel = name.replace(/\\/g, "/");
    const dest = path.join(dir, rel);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, data);
    written.push(rel);
  }

  // Find index.html — prefer the shallowest one.
  const indexes = written
    .filter((f) => f.toLowerCase().endsWith("index.html"))
    .sort(
      (a, b) =>
        a.split("/").length - b.split("/").length || a.length - b.length,
    );

  if (indexes.length === 0) {
    throw new Error("O .zip não contém um index.html");
  }
  return indexes[0];
}
