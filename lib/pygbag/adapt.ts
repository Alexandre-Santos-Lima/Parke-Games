import {
  asyncifyPyFiles,
  COMPAT_SHIM,
  hasModuleLevelFrame,
  neutralizeNumpy,
  wrapModuleInAsyncMain,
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
