import { getTravelService } from "@/lib/server/travelService";
import { serveMedia } from "@/lib/server/serveMedia";

export async function GET(req: Request, { params }: {
  params: Promise<{ token: string; id: string }>;
}) {
  const { token, id } = await params;
  const trip = await getTravelService().sharedJournal(token);
  if (!trip?.stops.some(stop => stop.media?.some(item => item.id === id))) {
    return new Response(null, { status: 404 });
  }
  return serveMedia(req, id, true);
}
