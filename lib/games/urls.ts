import { publicUrl } from "@/lib/storage";

/** Storage key of a file inside a game's playable bundle. */
export function gameKey(id: string, rel: string): string {
  return `games/${id}/${rel.replace(/^\/+/, "")}`;
}

/** Public URL the Play button opens. */
export function playUrl(id: string, entry: string): string {
  return publicUrl(gameKey(id, entry));
}
