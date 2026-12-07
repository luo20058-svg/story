import { assertLocalRequest, errorResponse } from "@/lib/server/localAccess";
import { check, text } from "@/lib/domain/itinerary";
import { readBodyWithinLimit } from "@/lib/server/requestSafety";
import { getTravelService } from "@/lib/server/travelService";

type Context = { params: Promise<{ id: string }> };

async function manage(req: Request, { params }: Context, action: "read" | "publish" | "revoke") {
  try {
    await assertLocalRequest(req);
    const { id } = await params;
    let publication;
    if (action === "publish") {
      const input = JSON.parse((await readBodyWithinLimit(req, 128 * 1024)).toString("utf8"));
      const identifiers = (items: unknown): string[] => {
        check(Array.isArray(items) && items.length <= 1000 && items.every(id =>
          typeof id === "string" && /^[\w-]{1,128}$/.test(id)), "INVALID_INPUT", "Invalid selection");
        return items;
      };
      const stopIds = identifiers(input.stopIds);
      check(stopIds.length > 0, "INVALID_INPUT", "Choose a stop");
      publication = { title: text(input.title, "title", 100), stopIds,
        noteIds: identifiers(input.noteIds), mediaIds: identifiers(input.mediaIds),
        coverId: input.coverId ? identifiers([input.coverId])[0] : undefined };
    }
    const token = await getTravelService().journalShare(id, action, publication);
    const publicOrigin = process.env.TRAVEL_STORY_PUBLIC_ORIGIN;
    return Response.json({
      publication: action === "read" && token ? await getTravelService().journalPublication(token) : null,
      path: token ? `/journal/${token}` : null,
      publicOrigin: publicOrigin ? new URL(publicOrigin).origin : null,
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export const GET = (req: Request, context: Context) => manage(req, context, "read");
export const POST = (req: Request, context: Context) => manage(req, context, "publish");
export const DELETE = (req: Request, context: Context) => manage(req, context, "revoke");
