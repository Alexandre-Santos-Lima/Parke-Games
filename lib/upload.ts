import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Persist an uploaded image under public/uploads and return its public path. */
export async function saveImage(file: File): Promise<string> {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const ext = EXT[file.type] ?? "png";
  const name = `${randomUUID()}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(UPLOAD_DIR, name), buf);
  return `/uploads/${name}`;
}

/** Best-effort removal of a previously uploaded image. */
export async function removeUpload(imageUrl: string) {
  if (!imageUrl.startsWith("/uploads/")) return;
  const safe = path
    .normalize(imageUrl)
    .replace(/^([/\\])+/, "")
    .replace(/\.\.(\/|\\|$)/g, "");
  await fs.rm(path.join(process.cwd(), "public", safe), { force: true });
}
