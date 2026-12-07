"use client";

import { tripCity } from "@/lib/cityTheme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TravelMap } from "./TravelMap";
import { journalStops } from "@/lib/journal";
import type { TravelMapEngine } from "@/lib/map/engine";
import type { Trip } from "@/lib/types";

export function JournalPlayer({ trip, token }: { trip: Trip; token: string }) {
  const stops = useMemo(() => journalStops(trip), [trip]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [engine, setEngine] = useState<TravelMapEngine | null>(null);
  const [mediaIndex, setMediaIndex] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const stop = stops[index];
  const item = stop?.media?.[mediaIndex];
  const url = item ? `/api/shared-journal/${token}/media/${encodeURIComponent(item.id)}` : "";

  useEffect(() => {
    if (stop) engine?.flyToStop(stop);
  }, [engine, stop]);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    if (playing) {
      void player.play().catch(() => setPlaying(false));
    } else {
      player.pause();
    }
  }, [playing, url]);

  const goTo = useCallback((next: number) => {
    setIndex(next);
    setMediaIndex(0);
  }, []);

  const advance = useCallback(() => {
    if (mediaIndex + 1 < (stop?.media?.length ?? 0)) setMediaIndex(mediaIndex + 1);
    else if (index < stops.length - 1) goTo(index + 1);
    else setPlaying(false);
  }, [goTo, index, mediaIndex, stop, stops.length]);

  useEffect(() => {
    if (!playing || item?.kind === "video") return;
    const timer = window.setTimeout(advance, 6500);
    return () => window.clearTimeout(timer);
  }, [advance, item, playing]);

  return (
    <main className="city-surface journal-themed" data-city-theme={tripCity(trip)?.id}>
      <div className="journal-shell journal-view">
      <header className="journal-heading">
        {trip.journalCoverId && <img className="journal-cover" alt=""
          src={`/api/shared-journal/${token}/media/${encodeURIComponent(trip.journalCoverId)}`} />}
        <p>{trip.startDate} — {trip.endDate}</p>
        <h1>{trip.name}</h1>
        {trip.description && <p>{trip.description}</p>}
      </header>
      {stop ? <>
        <div className="journal-grid">
          <section className="journal-map" aria-label="旅行路线地图">
            <TravelMap trip={trip} selectedStopId={stop.id} activeDay={stop.day}
              onReady={setEngine} onFail={() => setEngine(null)}
              onStopClick={clicked => goTo(stops.findIndex(item => item.id === clicked.id))} />
          </section>
          <section className="journal-story" aria-label="当前景点">
            <div className="journal-station" aria-live="polite">
              <p>第 {stop.day} 天 · 第 {index + 1} / {stops.length} 站</p>
              <h2>{stop.name}</h2>
              {stop.journalNote && <p className="journal-note">{stop.journalNote}</p>}
            </div>
            {item?.kind === "video" && (
              <video key={url} ref={video} src={url} controls playsInline preload="metadata"
                muted={playing} onEnded={() => { if (playing) advance(); }} onError={() => setPlaying(false)} />
            )}
            {item?.kind === "image" && <img key={url} src={url} alt={`${stop.name}的旅行照片`} />}
            {(stop.media?.length ?? 0) > 1 && (
              <div className="journal-actions" aria-label="这一站的素材">
                {stop.media?.map((media, i) => <button key={media.id} className="btn btn-ghost btn-sm"
                  aria-pressed={i === mediaIndex} onClick={() => { setPlaying(false); setMediaIndex(i); }}>
                  {media.kind === "video" ? "视频" : "照片"} {i + 1}
                </button>)}
              </div>
            )}
            <div className="journal-actions journal-controls">
              <button className="btn btn-ghost btn-sm" disabled={index === 0} onClick={() => goTo(index - 1)}>上一站</button>
              <button className="btn btn-sm" onClick={() => {
                if (playing) setPlaying(false);
                else {
                  if (index === stops.length - 1 && stops.length > 1) goTo(0);
                  setPlaying(true);
                }
              }}>{playing ? "暂停连播" : "逐站播放"}</button>
              <button className="btn btn-ghost btn-sm" disabled={index === stops.length - 1} onClick={() => goTo(index + 1)}>下一站</button>
            </div>
          </section>
        </div>
        <nav className="journal-index" aria-label="行程站点">
          {stops.map((entry, i) => <button key={entry.id}
            aria-current={i === index ? "step" : undefined} onClick={() => goTo(i)}>
            <span>第 {entry.day} 天</span>{entry.name}
          </button>)}
        </nav>
      </> : <p>这趟旅行目前没有景点。</p>}
      </div>
    </main>
  );
}
