import { unzipSync } from "fflate";
import { contentTypeFor, putObjects } from "@/lib/storage";
import { gameKey } from "@/lib/games/urls";

// Reject zip-slip / absolute paths.
function isSafeEntry(name: string): boolean {
  if (!name || name.startsWith("/") || name.startsWith("\\")) return false;
  if (/^[a-zA-Z]:/.test(name)) return false; // windows drive letter
  return !name.split(/[/\\]/).includes("..");
}

/**
 * Upload an HTML5 game export (microStudio "Export → HTML5", Godot web,
 * GDevelop, Construct...) to storage under games/<id>/ and return the entry
 * path (relative to that prefix) that the Play button should open.
 */
export async function writeHtml5Bundle(
  id: string,
  zip: Uint8Array,
): Promise<string> {
  const files = unzipSync(zip);

  const entries: { key: string; body: Uint8Array; contentType: string }[] = [];
  const written: string[] = [];

  for (const [name, data] of Object.entries(files)) {
    if (name.endsWith("/")) continue; // directory marker
    if (!isSafeEntry(name)) continue; // skip unsafe entries
    const rel = name.replace(/\\/g, "/");
    entries.push({
      key: gameKey(id, rel),
      body: data,
      contentType: contentTypeFor(rel),
    });
    written.push(rel);
  }

  // Find index.html — prefer the shallowest one. Checked BEFORE uploading so a
  // bad zip doesn't leave orphan objects behind.
  const indexes = written
    .filter((f) => f.toLowerCase().endsWith("index.html"))
    .sort(
      (a, b) =>
        a.split("/").length - b.split("/").length || a.length - b.length,
    );

  if (indexes.length === 0) {
    throw new Error("O .zip não contém um index.html");
  }

  await putObjects(entries);
  return indexes[0];
}
