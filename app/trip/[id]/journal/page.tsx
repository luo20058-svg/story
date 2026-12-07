"use client";

import { tripCity } from "@/lib/cityTheme";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { JournalCapture } from "@/components/JournalCapture";
import { journalStops } from "@/lib/journal";
import { useTrip } from "@/lib/useStore";

export default function CapturePage() {
  return <Suspense fallback={<main className="journal-shell">正在加载行程…</main>}>
    <CaptureForm />
  </Suspense>;
}

function CaptureForm() {
  const { id } = useParams<{ id: string }>();
  const query = useSearchParams();
  const trip = useTrip(id);
  const [selected, setSelected] = useState<string | null>(null);
  const stops = trip ? journalStops(trip) : [];
  const stop = stops.find(item => item.id === (selected ?? query.get("stop"))) ?? stops[0];

  return (
    <main className="journal-shell journal-editor city-surface" data-city-theme={trip ? tripCity(trip)?.id : undefined}>
      <Link href={`/trip/${id}`} className="journal-back">← 返回路线</Link>
      <h1>{trip?.name ?? "途中记录"}</h1>
      {stop ? <>
        <label htmlFor="journal-stop">选择要记录的景点</label>
        <select id="journal-stop" value={stop.id} onChange={event => setSelected(event.target.value)}>
          {stops.map(item => <option key={item.id} value={item.id}>第 {item.day} 天 · {item.name}</option>)}
        </select>
        <JournalCapture key={stop.id} tripId={id} stop={stop} />
      </> : <p>{trip ? "先在路线里添加一个景点。" : "正在加载行程，或该行程已删除。"}</p>}
    </main>
  );
}
