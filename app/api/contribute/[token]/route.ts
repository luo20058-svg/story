import { randomUUID } from "node:crypto";
import { deleteMedia, writeMedia } from "@/lib/server/db";
import { errorResponse } from "@/lib/server/localAccess";
import { RequestTooLargeError, safeDisplayName } from "@/lib/server/requestSafety";
import { getTravelService } from "@/lib/server/travelService";

type Context = { params: Promise<{ token: string }> };
const headers = { "Cache-Control": "private, no-store" };

export async function GET(_req: Request, { params }: Context) {
  const { token } = await params;
  const stops = /^[a-f0-9]{48}$/.test(token) ? await getTravelService().invitedStops(token) : null;
  return stops ? Response.json({ stops }, { headers }) : new Response(null, { status: 404, headers });
}

async function limitedBody(req: Request, limit: number) {
  if (Number(req.headers.get("content-length")) > limit) throw new RequestTooLargeError();
  const reader = req.body?.getReader();
  const chunks: Uint8Array[] = [];
  let count = 0;
  if (!reader) return Buffer.alloc(0);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      count += value.length;
      if (count > limit) {
        await reader.cancel();
        throw new RequestTooLargeError();
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks, count);
  } finally { reader.releaseLock(); }
}

export async function POST(req: Request, { params }: Context) {
  const { token } = await params;
  const query = new URL(req.url).searchParams;
  const stopId = query.get("stop") ?? "";
  const service = getTravelService();
  if (req.headers.get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403, headers });
  if (!/^[a-f0-9]{48}$/.test(token) || !(await service.invitedStops(token))?.some(stop => stop.id === stopId)) {
    return new Response(null, { status: 404, headers });
  }
  const contentType = req.headers.get("content-type")?.split(";")[0] ?? "";
  let mediaId: string | undefined;
  try {
    if (contentType === "text/plain") {
      const note = (await limitedBody(req, 8192)).toString("utf8");
      await service.addGuestRecord(token, stopId, { note });
    } else {
      if (!/^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|quicktime|webm))$/.test(contentType)) {
        return new Response(null, { status: 415, headers });
      }
      const bytes = await limitedBody(req, 50 * 1024 * 1024);
      if (!bytes.length) return new Response(null, { status: 400, headers });
      mediaId = `media_${randomUUID()}`;
      const name = safeDisplayName(query.get("name") ?? "", "同行素材");
      await writeMedia(mediaId, bytes, { name, contentType });
      await service.addGuestRecord(token, stopId, { media: {
        id: mediaId, name, kind: contentType.startsWith("video/") ? "video" : "image", createdAt: Date.now(),
      } });
    }
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    if (mediaId) await deleteMedia(mediaId);
    if (error instanceof RequestTooLargeError) return new Response(null, { status: 413, headers });
    return errorResponse(error);
  }
}
