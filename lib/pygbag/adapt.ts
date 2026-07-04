import {
  asyncifyPyFiles,
  COMPAT_SHIM,
  hasModuleLevelFrame,
  neutralizeNumpy,
} from "@/lib/pygbag/adaptProject";

/**
 * Best-effort transform of a single-file "desktop" Pygame script into
 * Pygbag-compatible code (async main loop that yields each frame).
 *
 * Two shapes are handled:
 *  - Loop at MODULE top level (`while True: ... flip()` in the script body):
 *    wrap the whole module in `async def main()` + `global` for top-level names
 *    (so class methods still resolve module globals), inject the yield, run it.
 *  - Loop INSIDE a function/method (e.g. `class Game: def run(self): while ...`):
 *    make that method async, `await` its callers up to the entry, and wrap the
 *    entry start call in `asyncio.run(...)`. (Same engine as the project zip.)
 */
export function toPygbag(code: string): string {
  const normalized = neutralizeNumpy(code.replace(/\r\n?/g, "\n"));
  const shim = `${COMPAT_SHIM}\n`;

  // Already async-driven — trust the author's own browser loop.
  if (/\basyncio\.run\s*\(/.test(normalized)) return shim + normalized;

  // Loop inside a function/method → use the function-aware async-ifier.
  if (!hasModuleLevelFrame(normalized)) {
    const decoded = { "main.py": normalized };
    asyncifyPyFiles(decoded, "main.py");
    return shim + decoded["main.py"];
  }

  // Loop at module top level → wrap the whole module in async main().
  return shim + wrapModuleInAsyncMain(normalized);
}

function wrapModuleInAsyncMain(normalized: string): string {
  const lines = normalized.split("\n");
  const imports: string[] = [];
  const bodyLines: string[] = [];
  const globals = new Set<string>();

  const collectAssign = (line: string) => {
    const m = line.match(/^([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*=(?!=)/);
    if (!m) return;
    for (const n of m[1].split(",")) globals.add(n.trim());
  };

  for (const line of lines) {
    if (/^(import\s+|from\s+\S+\s+import\s+)/.test(line)) {
      imports.push(line);
      continue;
    }
    // Top-level (no indentation) bindings become module globals.
    if (line.length && !/^\s/.test(line)) {
      const cls = line.match(/^class\s+([A-Za-z_]\w*)/);
      const def = line.match(/^(?:async\s+)?def\s+([A-Za-z_]\w*)/);
      if (cls) globals.add(cls[1]);
      else if (def) globals.add(def[1]);
      else collectAssign(line);
    }
    bodyLines.push(line);
  }

  // Build async body: shift into main(), inject yields, convert exits.
  const out: string[] = [];
  for (const raw of bodyLines) {
    const line = raw.replace(/\bsys\.exit\s*\([^)]*\)/g, "return");
    out.push(`    ${line}`);
    if (/pygame\.display\.(flip|update)\s*\(/.test(line)) {
      const indent = line.match(/^\s*/)?.[0] ?? "";
      out.push(`    ${indent}await asyncio.sleep(0)`);
    }
  }

  const header: string[] = [];
  if (!imports.some((l) => /^import\s+asyncio\b/.test(l))) {
    header.push("import asyncio");
  }
  header.push(...imports);

  const globalDecl =
    globals.size > 0 ? `    global ${[...globals].join(", ")}\n` : "";

  return `${header.join("\n")}\n\nasync def main():\n${globalDecl}${out.join("\n")}\n\nasyncio.run(main())\n`;
}
