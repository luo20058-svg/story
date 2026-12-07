"use client";

import { useRef, useState } from "react";
import { mediaUrl, putMediaBlob } from "@/lib/media";
import { addStopMedia, setJournalNote } from "@/lib/store";
import type { TripStop } from "@/lib/types";

export function JournalCapture({ tripId, stop }: { tripId: string; stop: TripStop }) {
  const [note, setNote] = useState(stop.journalNote ?? "");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const libraryInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  async function saveNote() {
    setBusy(true);
    setStatus("正在保存文字…");
    try {
      await setJournalNote(tripId, stop.id, note);
      setNote(note.trim());
      setStatus("文字已保存");
    } catch {
      setStatus("文字保存失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File) {
    setBusy(true);
    setStatus("正在上传…");
    try {
      const id = `media_${crypto.randomUUID()}`;
      await putMediaBlob(id, file);
      await addStopMedia(tripId, stop.id, {
        id,
        kind: file.type.startsWith("video/") ? "video" : "image",
        name: file.name,
        createdAt: Date.now(),
      });
      setStatus("素材已添加");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setStatus(message === "request-too-large" ? "文件过大，请选择较短的视频。" :
        message === "unsupported-media-type" ? "暂不支持该格式，请试试 MP4 视频或 JPG 图片。" :
          "上传未完成，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  function handleFileSelection(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void upload(file);
  }

  return (
    <section className="journal-capture">
      <h2>{stop.name}</h2>
      <label htmlFor="journal-note">这一站的文字</label>
      <textarea id="journal-note" maxLength={2000} rows={5} value={note}
        disabled={busy} placeholder="写下想记住的一刻…"
        onChange={event => setNote(event.target.value)} />
      <div className="journal-actions">
        <button className="btn" disabled={busy || note.trim() === (stop.journalNote ?? "")}
          onClick={saveNote}>保存文字</button>
        <button className="btn btn-ghost" disabled={busy}
          onClick={() => libraryInput.current?.click()}>上传照片或视频</button>
        <button className="btn btn-ghost" disabled={busy}
          onClick={() => cameraInput.current?.click()}>拍视频</button>
        <input ref={libraryInput} type="file" aria-label="选择照片或视频"
          accept="image/jpeg,image/png,image/gif,image/webp,image/avif,image/heic,image/heif,video/*" hidden
          onChange={handleFileSelection} />
        <input ref={cameraInput} type="file" aria-label="手机相机"
          accept="video/*" capture="environment" hidden onChange={handleFileSelection} />
      </div>
      <p role="status" className="journal-status">{status}</p>
      {!!stop.media?.length && (
        <ul className="journal-assets">
          {stop.media.map(item => <li key={item.id}>
            <a href={mediaUrl(item.id)} target="_blank" rel="noreferrer">{item.name}</a>
          </li>)}
        </ul>
      )}
    </section>
  );
}
