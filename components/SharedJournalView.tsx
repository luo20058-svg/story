"use client";

import { useEffect, useState } from "react";
import type { Trip } from "@/lib/types";
import { JournalPlayer } from "./JournalPlayer";

export function SharedJournalView({ token }: { token: string }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [message, setMessage] = useState("正在加载旅行手账…");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/shared-journal/${token}`, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (response.status === 404) {
          setMessage("分享链接已失效或已撤销。");
          return;
        }
        if (!response.ok) throw new Error();
        const data = await response.json();
        setTrip(data.trip);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMessage("手账加载失败，请刷新页面重试。");
      });
    return () => controller.abort();
  }, [token]);

  return trip ? <JournalPlayer trip={trip} token={token} /> :
    <main className="journal-shell"><p role="status">{message}</p></main>;
}
