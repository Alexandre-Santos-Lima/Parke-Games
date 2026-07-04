import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { removeGameBundle } from "@/lib/pygbag/generate";
import { removeUpload } from "@/lib/upload";

export const runtime = "nodejs";

// Admin only: delete a game (row + play bundle + uploaded image).
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const game = await prisma.game.findUnique({ where: { id } });
  if (!game) {
    return NextResponse.json({ error: "Jogo não encontrado" }, { status: 404 });
  }

  await prisma.game.delete({ where: { id } });
  await removeGameBundle(id);
  await removeUpload(game.imageUrl);

  return NextResponse.json({ ok: true });
}
