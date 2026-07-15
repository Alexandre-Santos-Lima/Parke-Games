import { randomUUID } from "node:crypto";
import { deleteObject, keyFromUrl, putObject } from "@/lib/storage";

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Store a cover image in object storage and return its public URL. */
export async function saveImage(file: File): Promise<string> {
  const ext = EXT[file.type] ?? "png";
  const key = `uploads/${randomUUID()}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  return putObject(key, bytes, file.type || undefined);
}

/** Best-effort removal of a previously uploaded cover image. */
export async function removeUpload(imageUrl: string) {
  const key = keyFromUrl(imageUrl);
  if (!key) return; // legacy /uploads/... path, or a URL that isn't ours
  await deleteObject(key).catch(() => {});
}
