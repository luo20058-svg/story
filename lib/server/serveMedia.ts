import { Readable } from "node:stream";
import { openMedia } from "./db";

export async function serveMedia(req: Request, id: string, shared = false) {
  const found = await openMedia(id);
  if (!found) return Response.json({ error: "素材不存在" }, { status: 404 });

  const { file, meta, size } = found;
  if (shared && !/^(?:image\/(?:jpeg|png|gif|webp|avif|heic|heif)|video\/[a-z0-9.+-]+)$/i.test(meta.contentType)) {
    await file.close();
    return new Response(null, { status: 415 });
  }

  const headers = new Headers({
    "Content-Type": meta.contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": shared ? "private, no-store" : "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'",
  });

  const range = req.headers.get("range");
  let start = 0;
  let end = size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match && (match[1] || match[2])) {
      start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      if (match[1] && match[2]) end = Math.min(Number(match[2]), end);
    }
    if (!match || (!match[1] && !match[2]) || start > end || start >= size) {
      await file.close();
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  }

  headers.set("Content-Length", String(end - start + 1));
  if (size === 0 || req.method === "HEAD") {
    await file.close();
    return new Response(null, { status: range ? 206 : 200, headers });
  }
  const stream = Readable.toWeb(file.createReadStream({ start, end })) as ReadableStream<Uint8Array>;
  return new Response(stream, { status: range ? 206 : 200, headers });
}
