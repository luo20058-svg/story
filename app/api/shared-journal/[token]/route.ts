import { getTravelService } from "@/lib/server/travelService";

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const trip = await getTravelService().sharedJournal(token);
  const headers = { "Cache-Control": "private, no-store" };
  if (!trip) return Response.json({ error: "分享链接已失效" }, { status: 404, headers });

  return Response.json({
    trip: {
      id: trip.id,
      name: trip.name,
      journalCoverId: trip.journalCoverId,
      startDate: trip.startDate,
      endDate: trip.endDate,
      description: trip.description,
      isPublic: true,
      createdAt: trip.createdAt,
      days: trip.days,
      stops: trip.stops,
      segments: trip.segments,
    },
  }, { headers });
}
