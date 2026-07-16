import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import {
  codeSchema,
  embedUrlSchema,
  gameBaseSchema,
  GAME_TYPES,
  type GameType,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  ZIP_MAX_BYTES,
  ZIP_TYPES,
} from "@/lib/games/validation";
import { unzipSync } from "fflate";
import { saveImage, removeUpload } from "@/lib/upload";
import {
  writeGameBundle,
  writePygameProjectBundle,
  removeGameBundle,
} from "@/lib/pygbag/generate";
import { adaptPygameProject } from "@/lib/pygbag/adaptProject";
import { writeHtml5Bundle } from "@/lib/games/html5";
import { resolveEmbedUrl, writeEmbedBundle } from "@/lib/games/embed";

export const runtime = "nodejs";

// Public: list games (newest first).
export async function GET() {
  const games = await prisma.game.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      author: true,
      imageUrl: true,
      type: true,
      embedUrl: true,
      entry: true,
      createdAt: true,
    },
  });
  return NextResponse.json(games);
}

// Signed-in users: publish a game. It is stamped with the author's id so only
// they (and the teacher) can change or remove it later.
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const form = await req.formData();
  const rawType = String(form.get("type") ?? "pygame");
  const type: GameType = GAME_TYPES.includes(rawType as GameType)
    ? (rawType as GameType)
    : "pygame";

  const base = gameBaseSchema.safeParse({
    title: form.get("title"),
    author: form.get("author"),
  });
  if (!base.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: base.error.flatten() },
      { status: 400 },
    );
  }

  // Image (card thumbnail) — required for both types.
  const image = form.get("image");
  if (!(image instanceof File) || image.size === 0) {
    return NextResponse.json(
      { error: "Imagem é obrigatória" },
      { status: 400 },
    );
  }
  if (!IMAGE_TYPES.includes(image.type as (typeof IMAGE_TYPES)[number])) {
    return NextResponse.json(
      { error: "Formato de imagem inválido — use png, jpg, webp ou gif" },
      { status: 400 },
    );
  }
  if (image.size > IMAGE_MAX_BYTES) {
    return NextResponse.json(
      { error: "Imagem muito grande (máx. 5MB)" },
      { status: 413 },
    );
  }

  // Validate the game payload BEFORE persisting anything.
  let code: string | null = null;
  let zipBuf: Uint8Array | null = null;
  let projectZipBuf: Uint8Array | null = null;
  let embedUrl: string | null = null;

  if (type === "pygame") {
    // Pygame can be a single pasted script OR a multi-file project .zip.
    const projectZip = form.get("projectZip");
    if (projectZip instanceof File && projectZip.size > 0) {
      const okType =
        ZIP_TYPES.includes(projectZip.type as (typeof ZIP_TYPES)[number]) ||
        projectZip.name.toLowerCase().endsWith(".zip");
      if (!okType) {
        return NextResponse.json(
          { error: "Arquivo inválido — envie um .zip do projeto" },
          { status: 400 },
        );
      }
      if (projectZip.size > ZIP_MAX_BYTES) {
        return NextResponse.json(
          { error: "Zip muito grande (máx. 60MB)" },
          { status: 413 },
        );
      }
      projectZipBuf = new Uint8Array(await projectZip.arrayBuffer());
    } else {
      const parsed = codeSchema.safeParse(form.get("code"));
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Código inválido" },
          { status: 400 },
        );
      }
      code = parsed.data;
    }
  } else if (type === "embed") {
    const parsed = embedUrlSchema.safeParse(form.get("url"));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "URL inválida" },
        { status: 400 },
      );
    }
    try {
      embedUrl = resolveEmbedUrl(parsed.data);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "URL inválida" },
        { status: 400 },
      );
    }
  } else {
    const zip = form.get("zip");
    if (!(zip instanceof File) || zip.size === 0) {
      return NextResponse.json(
        { error: "Envie o .zip exportado (Export → HTML5)" },
        { status: 400 },
      );
    }
    const okType =
      ZIP_TYPES.includes(zip.type as (typeof ZIP_TYPES)[number]) ||
      zip.name.toLowerCase().endsWith(".zip");
    if (!okType) {
      return NextResponse.json(
        { error: "Arquivo inválido — envie um .zip" },
        { status: 400 },
      );
    }
    if (zip.size > ZIP_MAX_BYTES) {
      return NextResponse.json(
        { error: "Zip muito grande (máx. 60MB)" },
        { status: 413 },
      );
    }
    zipBuf = new Uint8Array(await zip.arrayBuffer());
  }

  // Persist: image, row, then the play bundle. Roll back on bundle failure.
  const imageUrl = await saveImage(image);
  const game = await prisma.game.create({
    data: {
      ...base.data,
      type,
      code,
      embedUrl,
      imageUrl,
      multiplayer: type === "embed" && form.get("multiplayer") === "on",
      ownerId: viewer.id,
    },
  });

  let warnings: string[] = [];
  try {
    if (type === "pygame") {
      if (projectZipBuf) {
        const files = unzipSync(projectZipBuf);
        const adapted = adaptPygameProject(files);
        await writePygameProjectBundle(game.id, game.title, adapted.files);
        warnings = adapted.warnings;
      } else {
        await writeGameBundle(game.id, game.title, code!);
      }
    } else if (type === "embed") {
      await writeEmbedBundle(game.id, game.title, embedUrl!);
    } else {
      const entry = await writeHtml5Bundle(game.id, zipBuf!);
      await prisma.game.update({ where: { id: game.id }, data: { entry } });
      game.entry = entry;
    }
  } catch (err) {
    // Clean up so we don't leave a broken card behind.
    await prisma.game.delete({ where: { id: game.id } }).catch(() => {});
    await removeGameBundle(game.id);
    await removeUpload(imageUrl);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Falha ao processar o jogo",
      },
      { status: 400 },
    );
  }

  return NextResponse.json({ ...game, warnings }, { status: 201 });
}
