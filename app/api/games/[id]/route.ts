import { NextResponse } from "next/server";
import { unzipSync } from "fflate";
import { getViewer } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import {
  codeSchema,
  embedUrlSchema,
  gameBaseSchema,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  ZIP_MAX_BYTES,
  ZIP_TYPES,
} from "@/lib/games/validation";
import {
  removeGameBundle,
  writeGameBundle,
  writePygameProjectBundle,
} from "@/lib/pygbag/generate";
import { adaptPygameProject } from "@/lib/pygbag/adaptProject";
import { writeHtml5Bundle } from "@/lib/games/html5";
import { resolveEmbedUrl, writeEmbedBundle } from "@/lib/games/embed";
import { saveImage, removeUpload } from "@/lib/upload";

export const runtime = "nodejs";

/**
 * Authorize a write against one game: a student only reaches their own, the
 * teacher reaches every one. Returns the status to answer with on refusal.
 */
async function loadOwned(id: string) {
  const viewer = await getViewer();
  if (!viewer) return { error: "Não autenticado", status: 401 } as const;

  const game = await prisma.game.findUnique({ where: { id } });
  if (!game) return { error: "Jogo não encontrado", status: 404 } as const;

  if (!viewer.isAdmin && game.ownerId !== viewer.id) {
    return { error: "Esse jogo não é seu", status: 403 } as const;
  }
  return { game, viewer };
}

// Owner or teacher: delete a game (row + play bundle + cover image).
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const found = await loadOwned(id);
  if ("error" in found) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }

  await prisma.game.delete({ where: { id } });
  await removeGameBundle(id);
  await removeUpload(found.game.imageUrl);

  return NextResponse.json({ ok: true });
}

/**
 * Owner or teacher: edit a game. Every field is optional, so the same endpoint
 * covers "fix the title" and "replace the whole game". When new content comes
 * in, the play bundle is rebuilt in place (same id, same public URL).
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const found = await loadOwned(id);
  if ("error" in found) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }
  const { game } = found;

  const form = await req.formData();
  const base = gameBaseSchema.safeParse({
    title: form.get("title") ?? game.title,
    author: form.get("author") ?? game.author,
  });
  if (!base.success) {
    return NextResponse.json(
      { error: "Dados inválidos", details: base.error.flatten() },
      { status: 400 },
    );
  }

  const data: {
    title: string;
    author: string;
    imageUrl?: string;
    code?: string | null;
    embedUrl?: string;
    entry?: string;
    multiplayer?: boolean;
    ownerId?: string | null;
  } = { title: base.data.title, author: base.data.author };

  if (game.type === "embed")
    data.multiplayer = form.get("multiplayer") === "on";

  // Handing a game to someone else is the teacher's call only. A student must
  // never be able to give their game away, nor claim another one.
  const rawOwner = form.get("ownerId");
  if (found.viewer.isAdmin && typeof rawOwner === "string") {
    if (rawOwner === "") {
      data.ownerId = null;
    } else {
      const target = await prisma.user.findUnique({
        where: { id: rawOwner },
        select: { id: true },
      });
      if (!target) {
        return NextResponse.json(
          { error: "Usuário não encontrado" },
          { status: 400 },
        );
      }
      data.ownerId = target.id;
    }
  }

  // --- optional new cover, validated before anything is written -----------
  const image = form.get("image");
  const hasImage = image instanceof File && image.size > 0;
  if (hasImage) {
    if (!IMAGE_TYPES.includes(image.type as (typeof IMAGE_TYPES)[number])) {
      return NextResponse.json(
        { error: "Formato de imagem inválido, use png, jpg, webp ou gif" },
        { status: 400 },
      );
    }
    if (image.size > IMAGE_MAX_BYTES) {
      return NextResponse.json(
        { error: "Imagem muito grande (máx. 5MB)" },
        { status: 413 },
      );
    }
  }

  // --- optional new content ----------------------------------------------
  const zip = form.get(game.type === "pygame" ? "projectZip" : "zip");
  const hasZip = zip instanceof File && zip.size > 0;
  if (hasZip) {
    const okType =
      ZIP_TYPES.includes(zip.type as (typeof ZIP_TYPES)[number]) ||
      zip.name.toLowerCase().endsWith(".zip");
    if (!okType) {
      return NextResponse.json(
        { error: "Arquivo inválido, envie um .zip" },
        { status: 400 },
      );
    }
    if (zip.size > ZIP_MAX_BYTES) {
      return NextResponse.json(
        { error: "Zip muito grande (máx. 60MB)" },
        { status: 413 },
      );
    }
  }

  const rawCode = form.get("code");
  const hasCode =
    game.type === "pygame" &&
    !hasZip &&
    typeof rawCode === "string" &&
    rawCode.trim() !== "";
  if (hasCode) {
    const parsed = codeSchema.safeParse(rawCode);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Código inválido" },
        { status: 400 },
      );
    }
    data.code = parsed.data;
  }

  const rawUrl = form.get("url");
  const hasUrl =
    game.type === "embed" && typeof rawUrl === "string" && rawUrl.trim() !== "";
  if (hasUrl) {
    const parsed = embedUrlSchema.safeParse(rawUrl);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "URL inválida" },
        { status: 400 },
      );
    }
    try {
      data.embedUrl = resolveEmbedUrl(parsed.data);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "URL inválida" },
        { status: 400 },
      );
    }
  }

  // --- rebuild the playable bundle ---------------------------------------
  const warnings: string[] = [];
  const title = data.title;
  try {
    if (game.type === "pygame" && hasZip) {
      const files = unzipSync(
        new Uint8Array(await (zip as File).arrayBuffer()),
      );
      const adapted = adaptPygameProject(files);
      await removeGameBundle(id); // old assets must not linger
      await writePygameProjectBundle(id, title, adapted.files);
      warnings.push(...adapted.warnings);
      data.code = null;
      data.entry = "index.html";
    } else if (game.type === "pygame" && hasCode) {
      await writeGameBundle(id, title, data.code as string);
      data.entry = "index.html";
    } else if (game.type === "html5" && hasZip) {
      await removeGameBundle(id);
      data.entry = await writeHtml5Bundle(
        id,
        new Uint8Array(await (zip as File).arrayBuffer()),
      );
    } else if (game.type === "embed" && hasUrl) {
      data.entry = await writeEmbedBundle(id, title, data.embedUrl as string);
    } else if (title !== game.title) {
      // The title is baked into the generated shell, so keep it in sync even
      // when the game itself did not change. HTML5 exports ship their own page.
      if (game.type === "embed" && game.embedUrl) {
        await writeEmbedBundle(id, title, game.embedUrl);
      } else if (game.type === "pygame" && game.code) {
        await writeGameBundle(id, title, game.code);
      }
    }
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Falha ao processar o jogo",
      },
      { status: 400 },
    );
  }

  // Storage settled: only now touch the row, then drop the replaced cover.
  if (hasImage) data.imageUrl = await saveImage(image as File);
  const updated = await prisma.game.update({ where: { id }, data });
  if (hasImage) await removeUpload(game.imageUrl);

  return NextResponse.json({ ...updated, warnings });
}
