import { z } from "zod";

export const gameBaseSchema = z.object({
  title: z.string().trim().min(1, "Título é obrigatório").max(120),
  author: z.string().trim().min(1, "Autor é obrigatório").max(120),
});

export type GameBase = z.infer<typeof gameBaseSchema>;

export const GAME_TYPES = ["pygame", "html5", "embed"] as const;
export type GameType = (typeof GAME_TYPES)[number];

export const codeSchema = z
  .string()
  .min(1, "Código é obrigatório")
  .max(500_000);

export const embedUrlSchema = z
  .string()
  .trim()
  .min(1, "URL é obrigatória")
  .max(2000)
  .url("URL inválida")
  .refine((u) => /^https?:\/\//i.test(u), "A URL deve começar com http(s)://");

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5MB
export const IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const ZIP_MAX_BYTES = 60 * 1024 * 1024; // 60MB
// Some browsers report empty/odd MIME for .zip — we also accept by extension.
export const ZIP_TYPES = [
  "application/zip",
  "application/x-zip-compressed",
  "application/x-zip",
  "multipart/x-zip",
  "",
] as const;
