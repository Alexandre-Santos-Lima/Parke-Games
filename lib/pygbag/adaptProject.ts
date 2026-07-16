/**
 * Best-effort adaptation of a multi-file desktop Pygame project into a
 * Pygbag-compatible project (async main loop), operating on a file map from an
 * uploaded zip.
 *
 * Strategy (heuristic, not a full transpiler):
 *  1. Strip a single wrapping folder (GitHub zips are `Repo-main/...`).
 *  2. Require a top-level `main.py` entry.
 *  3. In every `.py`: inject `await asyncio.sleep(0)` after each
 *     `pygame.display.flip()/update()`, and mark the enclosing function async.
 *  4. Propagate: callers of an async function get `await` (and become async
 *     themselves); the entry's top-level start call is wrapped in
 *     `asyncio.run(...)`.
 *  5. Add `import asyncio` where needed.
 *
 * It won't handle every project (deep/indirect call graphs, threads, etc.), so
 * it returns warnings; packaging still succeeds so assets/modules load.
 */

/**
 * Injected at the top of the entry main.py for every Pygame game. It papers
 * over the two most common "works on desktop, crashes in the browser" gaps:
 *   1. `pygame.time.set_timer` isn't implemented on WASM — we emulate it with
 *      an asyncio task that posts the event periodically.
 *   2. Browser SDL_mixer lacks some codecs (mp3/mp4) and sndarray — audio calls
 *      are made non-fatal (fall back to silence) instead of crashing the game.
 */
export const COMPAT_SHIM = `# === runner WASM-compat shim (auto-injected) ===
import asyncio as _rnr_aio
import pygame as _rnr_pg

# --- pygame.time.set_timer: not implemented on WASM -> emulate with asyncio ---
_rnr_timers = {}
def _rnr_set_timer(event, millis=0, loops=0):
    _et = getattr(event, "type", event)
    _old = _rnr_timers.pop(_et, None)
    if _old is not None:
        _old.cancel()
    if not millis or millis <= 0:
        return
    async def _rnr_tick():
        _c = 0
        while True:
            await _rnr_aio.sleep(millis / 1000.0)
            try:
                _ev = event if hasattr(event, "type") else _rnr_pg.event.Event(_et)
                _rnr_pg.event.post(_ev)
            except Exception:
                pass
            _c += 1
            if loops and _c >= loops:
                break
    try:
        _rnr_timers[_et] = _rnr_aio.ensure_future(_rnr_tick())
    except Exception:
        pass
_rnr_pg.time.set_timer = _rnr_set_timer

# --- audio safety: never let a missing codec/sndarray crash the game ---
# Init the mixer ONCE here, then no-op the game's own init/pre_init: on WASM,
# re-initializing the mixer with custom params can break a later set_mode
# ("video driver did not add any displays").
try:
    _rnr_pg.mixer.init()
except Exception:
    pass
def _rnr_noop(*a, **k):
    return None
_rnr_pg.mixer.init = _rnr_noop
_rnr_pg.mixer.pre_init = _rnr_noop

class _RnrSilent:
    def play(self, *a, **k): return self
    def stop(self, *a, **k): pass
    def queue(self, *a, **k): pass
    def fadeout(self, *a, **k): pass
    def set_volume(self, *a, **k): pass
    def get_volume(self, *a, **k): return 0.0
    def get_length(self, *a, **k): return 0.0
    def get_busy(self, *a, **k): return False
    def get_num_channels(self, *a, **k): return 0

def _rnr_guard(mod, name, fallback=None):
    _orig = getattr(mod, name, None)
    if _orig is None: return
    def _w(*a, **k):
        try: return _orig(*a, **k)
        except Exception: return fallback() if callable(fallback) else fallback
    setattr(mod, name, _w)

_rnr_guard(_rnr_pg.mixer, "Sound", _RnrSilent)
try:
    # accessing pygame.sndarray raises NotImplementedError (not AttributeError)
    # when numpy is absent, so hasattr() would NOT catch it — use try/except.
    _rnr_snd = _rnr_pg.sndarray
    _rnr_guard(_rnr_snd, "make_sound", _RnrSilent)
except Exception:
    pass

class _RnrChannel:
    def __init__(self, ch): self._c = ch
    def play(self, *a, **k):
        try: return self._c.play(*a, **k)
        except Exception: return None
    def __getattr__(self, n): return getattr(self._c, n)

_rnr_MakeChannel = _rnr_pg.mixer.Channel
def _rnr_channel(*a, **k):
    try:
        return _RnrChannel(_rnr_MakeChannel(*a, **k))
    except Exception:
        return _RnrSilent()
_rnr_pg.mixer.Channel = _rnr_channel

for _n in ("set_num_channels", "set_reserved"):
    _rnr_guard(_rnr_pg.mixer, _n)
for _n in ("load", "play", "stop", "pause", "unpause", "set_volume", "fadeout"):
    _rnr_guard(_rnr_pg.mixer.music, _n)
# === end shim ===
`;

export type AdaptResult = {
  files: Record<string, Uint8Array>;
  entry: string; // always "main.py"
  warnings: string[];
};

const dec = new TextDecoder();
const enc = new TextEncoder();

function indentOf(line: string): number {
  return line.match(/^\s*/)?.[0].length ?? 0;
}

/**
 * Loading numpy in Pygbag breaks the SDL video driver ("did not add any
 * displays"), and numpy is only used for things that don't work in the browser
 * anyway (pygame.sndarray procedural audio). We hide `import numpy` from
 * Pygbag's static package scanner by rewriting it to `__import__("numpy")`, so
 * numpy is never preloaded; at runtime the import fails and the game's own
 * `except ImportError` path runs it without numpy (muted).
 */
export function neutralizeNumpy(text: string): string {
  return text
    .replace(
      /^(\s*)import\s+numpy\s+as\s+(\w+)\b.*$/gm,
      '$1$2 = __import__("numpy")  # web: numpy not preloaded',
    )
    .replace(
      /^(\s*)import\s+numpy\s*$/gm,
      '$1numpy = __import__("numpy")  # web: numpy not preloaded',
    );
}

function stripCommonFolder(
  files: Record<string, Uint8Array>,
): Record<string, Uint8Array> {
  const paths = Object.keys(files).filter((p) => !p.endsWith("/"));
  if (paths.length === 0) return files;
  const tops = new Set(paths.map((p) => p.split("/")[0]));
  if (tops.size !== 1) return files;
  if (!paths.every((p) => p.includes("/"))) return files;
  const prefix = `${[...tops][0]}/`;
  const out: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(files)) {
    if (k.endsWith("/")) continue;
    out[k.slice(prefix.length)] = v;
  }
  return out;
}

function isSafePath(name: string): boolean {
  if (!name || name.startsWith("/") || name.startsWith("\\")) return false;
  if (/^[a-zA-Z]:/.test(name)) return false;
  return !name.split(/[/\\]/).includes("..");
}

const FRAME_RE = /pygame\.display\.(flip|update)\s*\(/;

const DEF_RE = /^(\s*)(async\s+)?def\s+([A-Za-z_]\w*)/;

/**
 * The `def` whose body actually contains line `i` (its nearest ancestor
 * function), or null if line `i` is at module level. Tracks the running minimum
 * indent so a sibling/closed def above the line is not mistaken for an ancestor.
 */
function enclosingDef(
  lines: string[],
  i: number,
): { m: RegExpMatchArray; idx: number } | null {
  let blockMin = indentOf(lines[i]);
  for (let j = i - 1; j >= 0; j--) {
    const lj = lines[j];
    if (!lj.trim() || /^\s*#/.test(lj)) continue; // ignore blank/comment
    const m = lj.match(DEF_RE);
    if (m && m[1].length < blockMin) return { m, idx: j };
    const li = indentOf(lj);
    if (li < blockMin) blockMin = li;
  }
  return null;
}

/** True if any render frame (flip/update) sits at module top level (outside any def). */
export function hasModuleLevelFrame(code: string): boolean {
  const lines = code.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (FRAME_RE.test(lines[i]) && !enclosingDef(lines, i)) return true;
  }
  return false;
}

/**
 * Shared async-ifier for the "loop lives inside a function/method" case:
 *  - the function containing flip/update becomes `async def`
 *  - `await asyncio.sleep(0)` is injected after each flip/update
 *  - callers of those async functions get `await` (and become async too)
 *  - the entry file's top-level start call is wrapped in `asyncio.run(...)`
 *  - `import asyncio` is ensured where needed
 * Mutates `decoded` in place.
 */
export function asyncifyPyFiles(
  decoded: Record<string, string>,
  entryName = "main.py",
): void {
  const asyncNames = new Set<string>();

  // Pass 1: inject yields + mark enclosing functions async.
  for (const path of Object.keys(decoded)) {
    const lines = decoded[path].split("\n");
    const makeAsyncAt = new Set<number>();

    lines.forEach((line, i) => {
      if (!FRAME_RE.test(line)) return;
      const enc = enclosingDef(lines, i);
      if (enc) {
        makeAsyncAt.add(enc.idx);
        if (!enc.m[2]) asyncNames.add(enc.m[3]);
      }
    });

    if (makeAsyncAt.size === 0) continue;

    const out: string[] = [];
    lines.forEach((line, i) => {
      let l = line;
      if (makeAsyncAt.has(i)) l = l.replace(/(^\s*)def\s/, "$1async def ");
      out.push(l);
      if (FRAME_RE.test(line)) {
        const ind = line.match(/^\s*/)?.[0] ?? "";
        out.push(`${ind}await asyncio.sleep(0)`);
      }
    });
    decoded[path] = out.join("\n");
  }

  // Pass 2: propagate async to callers (bounded).
  for (let iter = 0; iter < 8; iter++) {
    let changed = false;
    const names = [...asyncNames];
    if (names.length === 0) break;
    for (const path of Object.keys(decoded)) {
      const lines = decoded[path].split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^\s*(async\s+)?def\s/.test(line)) continue; // skip definitions
        if (/\bawait\b/.test(line) || /asyncio\.run\s*\(/.test(line)) continue;
        const called = names.find((n) =>
          new RegExp(`\\b${n}\\s*\\(`).test(line),
        );
        if (!called) continue;

        const enc = enclosingDef(lines, i);
        if (enc) {
          lines[i] = line.replace(/^(\s*)/, "$1await ");
          if (!enc.m[2]) {
            lines[enc.idx] = lines[enc.idx].replace(
              /(^\s*)def\s/,
              "$1async def ",
            );
            asyncNames.add(enc.m[3]);
          }
          changed = true;
        } else if (path === entryName) {
          // entry start call (top-level or under `if __name__`)
          lines[i] = line.replace(/^(\s*)(.*\S)\s*$/, "$1asyncio.run($2)");
          changed = true;
        }
      }
      decoded[path] = lines.join("\n");
    }
    if (!changed) break;
  }

  // Ensure `import asyncio` in files that use async/await.
  for (const path of Object.keys(decoded)) {
    const text = decoded[path];
    if (!/\b(async def|await |asyncio\.)/.test(text)) continue;
    if (/^\s*import\s+asyncio\b/m.test(text)) continue;
    decoded[path] = `import asyncio\n${text}`;
  }
}

/**
 * Wrap a whole module whose game loop sits at top level into `async def main()`
 * (+ `global` for top-level names, so class methods still resolve them), inject
 * the per-frame yield, and drive it with `asyncio.run`.
 *
 * Shared by the paste-code path and the project-zip path: both shapes show up
 * in real projects, and a top-level `while True:` is the most common way a kid
 * writes their first game.
 */
export function wrapModuleInAsyncMain(normalized: string): string {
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
    if (FRAME_RE.test(line)) {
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

export function adaptPygameProject(
  input: Record<string, Uint8Array>,
): AdaptResult {
  const warnings: string[] = [];
  // Drop unsafe (zip-slip) entries before anything else.
  const safe: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(input)) {
    if (!k.endsWith("/") && isSafePath(k)) safe[k] = v;
  }
  const files = stripCommonFolder(safe);

  if (!files["main.py"]) {
    throw new Error(
      "O projeto precisa ter um main.py na raiz do zip (entry point).",
    );
  }

  const decoded: Record<string, string> = {};
  for (const [path, bytes] of Object.entries(files)) {
    if (!path.endsWith(".py")) continue;
    decoded[path] = neutralizeNumpy(dec.decode(bytes).replace(/\r\n?/g, "\n"));
  }

  // Warn about audio codecs that often fail in the browser.
  if (Object.keys(files).some((p) => /\.(mp3|mp4|m4a|aac)$/i.test(p))) {
    warnings.push(
      "O projeto usa áudio .mp3/.mp4, que pode não tocar no navegador (prefira .ogg/.wav).",
    );
  }

  // Turn the blocking loop async. Two shapes show up in real projects and BOTH
  // must be handled: a loop at module top level (the usual first game) and a
  // loop inside a method/class (PyPacman-style). Handling only the second one
  // silently shipped a game that froze the browser.
  if (/\basyncio\.run\s*\(/.test(decoded["main.py"])) {
    // Already async-driven: trust the author's own browser loop.
  } else if (hasModuleLevelFrame(decoded["main.py"])) {
    decoded["main.py"] = wrapModuleInAsyncMain(decoded["main.py"]);
  } else {
    asyncifyPyFiles(decoded, "main.py");
  }

  if (!/asyncio\.run\s*\(/.test(decoded["main.py"])) {
    warnings.push(
      "Não consegui identificar a chamada que inicia o jogo no main.py. Pode ser necessário ajustar o loop para async manualmente.",
    );
  }

  // Always prepend the WASM-compat shim (set_timer emulation + audio safety).
  decoded["main.py"] = `${COMPAT_SHIM}\n${decoded["main.py"]}`;

  // Re-encode transformed .py back into the file map.
  const outFiles: Record<string, Uint8Array> = {};
  for (const [path, bytes] of Object.entries(files)) {
    outFiles[path] = decoded[path] ? enc.encode(decoded[path]) : bytes;
  }

  return { files: outFiles, entry: "main.py", warnings };
}
