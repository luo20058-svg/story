import { assertLocalRequest, errorResponse } from "@/lib/server/localAccess";
import { getTravelService } from "@/lib/server/travelService";

type Context = { params: Promise<{ id: string }> };

async function manage(req: Request, { params }: Context, action: "read" | "create" | "revoke") {
  try {
    await assertLocalRequest(req);
    const { id } = await params;
    const token = await getTravelService().journalInvite(id, action);
    return Response.json({ path: token ? `/contribute/${token}` : null,
      publicOrigin: process.env.TRAVEL_STORY_PUBLIC_ORIGIN ?? null }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) { return errorResponse(error); }
}

export const GET = (req: Request, context: Context) => manage(req, context, "read");
export const POST = (req: Request, context: Context) => manage(req, context, "create");
export const DELETE = (req: Request, context: Context) => manage(req, context, "revoke");
