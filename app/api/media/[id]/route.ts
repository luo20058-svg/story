import { assertLocalRequest, errorResponse } from "@/lib/server/localAccess";
// 素材读取 / 删除：GET /api/media/<id>（支持 Range，视频可拖进度条），DELETE 删除
import { NextRequest } from "next/server";
import { deleteMedia } from "@/lib/server/db";
import { serveMedia } from "@/lib/server/serveMedia";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try { await assertLocalRequest(req); } catch (error) { return errorResponse(error); }
  const { id } = await ctx.params;
  return serveMedia(req, id);
}

export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try { await assertLocalRequest(req); } catch (error) { return errorResponse(error); }
  const { id } = await ctx.params;
  try {
    await deleteMedia(id);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 400 });
  }
}
