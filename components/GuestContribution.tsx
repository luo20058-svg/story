"use client";

import { useEffect, useRef, useState } from "react";

export function GuestContribution({ token }: { token: string }) {
  const [stops, setStops] = useState<{ id: string; name: string; day: number }[]>([]);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("正在读取邀请…");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const endpoint = `/api/contribute/${token}`;

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      setStops(data.stops);
      setSelected(data.stops[0]?.id ?? "");
      setStatus(data.stops.length ? "" : "行程还没有可记录的景点。");
    }).catch(() => { if (!controller.signal.aborted) setStatus("邀请已失效，或暂时无法访问。"); });
    return () => controller.abort();
  }, [endpoint]);

  async function submit(file?: File) {
    if (busy) return;
    setBusy(true);
    setStatus("正在提交…");
    const query = new URLSearchParams({ stop: selected, ...(file ? { name: file.name } : {}) });
    try {
      const result = await fetch(`${endpoint}?${query}`, { method: "POST",
        headers: { "Content-Type": file?.type || "text/plain" }, body: file ?? note });
      if (!result.ok) {
        if (result.status === 413) throw new Error("素材不能超过 50 MB。");
        if (result.status === 415) throw new Error("请使用 JPG、PNG、WebP、MP4 或 MOV 格式。");
        throw new Error("提交失败，请检查邀请是否仍然有效。");
      }
      if (!file) setNote("");
      setStatus("已交给旅行发起人。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "提交失败，请重试。");
    } finally { setBusy(false); }
  }

  return <main className="journal-shell journal-editor">
    <h1>同行记录</h1>
    {selected && <section className="journal-capture">
      <label htmlFor="guest-stop">选择景点</label>
      <select id="guest-stop" value={selected} disabled={busy} onChange={event => setSelected(event.target.value)}>
        {stops.map(stop => <option key={stop.id} value={stop.id}>第 {stop.day} 天 · {stop.name}</option>)}
      </select>
      <label htmlFor="guest-note">留下你的记录</label>
      <textarea id="guest-note" rows={4} maxLength={2000} value={note} disabled={busy}
        onChange={event => setNote(event.target.value)} />
      <div className="journal-actions">
        <button className="btn" disabled={busy || !note.trim()} onClick={() => void submit()}>提交文字</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => input.current?.click()}>上传照片或视频</button>
        <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
          onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void submit(file); }} />
      </div>
    </section>}
    <p role="status">{status}</p>
  </main>;
}
