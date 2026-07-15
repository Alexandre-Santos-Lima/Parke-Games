import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

/**
 * Object storage (MinIO, S3-compatible).
 *
 * Everything users upload — cover images and playable game bundles — lives
 * here, never on the container disk: Next's static `public/` is baked at build
 * time, so files written there at runtime are not served in production.
 */

const endpoint = process.env.MINIO_ENDPOINT ?? "";
const bucket = process.env.MINIO_BUCKET ?? "";
const publicBase = (process.env.MINIO_PUBLIC_URL ?? endpoint ?? "").replace(
  /\/+$/,
  "",
);

function client(): S3Client {
  if (!endpoint || !bucket) {
    throw new Error(
      "Storage não configurado — defina MINIO_ENDPOINT, MINIO_BUCKET, MINIO_ACCESS_KEY e MINIO_SECRET_KEY",
    );
  }
  return new S3Client({
    endpoint,
    region: process.env.MINIO_REGION ?? "us-east-1",
    forcePathStyle: true, // MinIO serves buckets as /<bucket>/<key>
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY ?? "",
      secretAccessKey: process.env.MINIO_SECRET_KEY ?? "",
    },
  });
}

/** Public URL of an object (bucket must allow anonymous GetObject). */
export function publicUrl(key: string): string {
  return `${publicBase}/${bucket}/${key}`;
}

/** Object key from a public URL, or null when the URL is not ours. */
export function keyFromUrl(url: string): string | null {
  const prefix = `${publicBase}/${bucket}/`;
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}

const CONTENT_TYPES: Record<string, string> = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  wasm: "application/wasm",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  mp4: "video/mp4",
  ttf: "font/ttf",
  woff: "font/woff",
  woff2: "font/woff2",
  txt: "text/plain; charset=utf-8",
  xml: "application/xml",
};

export function contentTypeFor(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

export async function putObject(
  key: string,
  body: Uint8Array | string,
  contentType?: string,
): Promise<string> {
  await client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: typeof body === "string" ? Buffer.from(body, "utf8") : body,
      ContentType: contentType ?? contentTypeFor(key),
    }),
  );
  return publicUrl(key);
}

/** Upload many objects with bounded concurrency (game bundles can be large). */
export async function putObjects(
  entries: { key: string; body: Uint8Array | string; contentType?: string }[],
  concurrency = 8,
): Promise<void> {
  const queue = [...entries];
  const workers = Array.from(
    { length: Math.min(concurrency, queue.length) },
    async () => {
      for (let item = queue.pop(); item; item = queue.pop()) {
        await putObject(item.key, item.body, item.contentType);
      }
    },
  );
  await Promise.all(workers);
}

/** Delete every object under a prefix (best-effort). */
export async function deletePrefix(prefix: string): Promise<void> {
  const s3 = client();
  let token: string | undefined;

  do {
    const listed = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    const keys = (listed.Contents ?? [])
      .map((o) => o.Key)
      .filter((k): k is string => !!k);

    if (keys.length > 0) {
      await s3.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
        }),
      );
    }
    token = listed.IsTruncated ? listed.NextContinuationToken : undefined;
  } while (token);
}

export async function deleteObject(key: string): Promise<void> {
  await deletePrefix(key);
}

/**
 * Create the bucket if it does not exist and open it for anonymous reads —
 * games and cover images are served straight from MinIO to the browser.
 * Never throws: a credential without admin rights just logs a warning.
 */
export async function ensureBucket(): Promise<void> {
  if (!endpoint || !bucket) {
    console.warn("[storage] MINIO_* não configurado — uploads vão falhar");
    return;
  }

  const s3 = client();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    try {
      await s3.send(new CreateBucketCommand({ Bucket: bucket }));
      console.log(`[storage] bucket "${bucket}" criado`);
    } catch (err) {
      console.warn(`[storage] não consegui criar o bucket "${bucket}":`, err);
      return;
    }
  }

  try {
    await s3.send(
      new PutBucketPolicyCommand({
        Bucket: bucket,
        Policy: JSON.stringify({
          Version: "2012-10-17",
          Statement: [
            {
              Effect: "Allow",
              Principal: { AWS: ["*"] },
              Action: ["s3:GetObject"],
              Resource: [`arn:aws:s3:::${bucket}/*`],
            },
          ],
        }),
      }),
    );
  } catch {
    console.warn(
      `[storage] não consegui aplicar a policy de leitura pública em "${bucket}". ` +
        `Rode manualmente: mc anonymous set download <alias>/${bucket}`,
    );
  }
}
