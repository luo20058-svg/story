"use client";

import { useRef, useState } from "react";
import type { JournalPublication } from "@/lib/journalPublication";
import type { Trip } from "@/lib/types";

function toggle(items: string[], id: string, checked: boolean) {
  return checked ? [...items, id] : items.filter(item => item !== id);
}

export function JournalShare({ trip }: { trip: Trip }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<"publish" | "invite">("publish");
  const [links, setLinks] = useState({ publish: "", invite: "" });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<JournalPublication>({
    title: trip.name, stopIds: trip.stops.filter(stop => stop.type !== "hotel").map(stop => stop.id),
    noteIds: [], mediaIds: [],
  });
  const visible = trip.stops.filter(stop => selection.stopIds.includes(stop.id));
  const images = visible.flatMap(stop => (stop.media ?? []).filter(item =>
    item.kind === "image" && selection.mediaIds.includes(item.id)));

  async function change(mode: typeof type, method: "GET" | "POST" | "DELETE") {
    setBusy(true);
    setStatus("");
    setType(mode);
    try {
      const endpoint = mode === "publish" ? "journal" : "journal-invite";
      const body = mode === "publish" && method === "POST" ? JSON.stringify({
        ...selection,
        stopIds: visible.map(stop => stop.id),
        noteIds: selection.noteIds.filter(id => visible.some(stop =>
          stop.id === id || stop.guestNotes?.some(note => note.id === id))),
        mediaIds: selection.mediaIds.filter(id => visible.some(stop => stop.media?.some(item => item.id === id))),
        coverId: images.some(img => img.id === selection.coverId) ? selection.coverId : undefined,
      }) : undefined;
      const response = await fetch(`/api/${endpoint}/${trip.id}`, {
        method, cache: "no-store", body, headers: body ? { "Content-Type": "application/json" } : undefined,
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setLinks(previous => ({ ...previous, [mode]: data.path ? new URL(data.path, data.publicOrigin ?? location.origin).href : "" }));
      if (data.publication) setSelection(data.publication);
      if (method === "DELETE") setStatus("链接已撤销");
      if (method === "POST") setStatus(mode === "publish" ? "手账已发布" : "邀请链接已生成");
    } catch {
      setStatus("操作失败，请重试。");
    } finally { setBusy(false); }
  }

  function open(mode: typeof type) {
    dialog.current?.showModal();
    void change(mode, "GET");
  }

  return <>
    <button className="btn btn-ghost btn-sm" onClick={() => open("invite")}>邀请同行</button>
    <button className="btn btn-ghost btn-sm" onClick={() => open("publish")}>分享手账</button>
    <dialog ref={dialog} className="journal-dialog auto-plan">
      <div className="journal-dialog-head">
        <h2>{type === "publish" ? "分享手账" : "邀请同行"}</h2>
        <form method="dialog"><button className="btn btn-ghost btn-sm">关闭</button></form>
      </div>
      <div className="journal-actions">
        <button className="btn" disabled={busy || (type === "publish" && (!visible.length || !selection.title.trim()))}
          onClick={() => void change(type, "POST")}>
          {type === "publish" ? (links.publish ? "更新发布内容" : "发布手账") : "生成邀请链接"}
        </button>
        {links[type] && <>
          <a className="btn btn-ghost" href={links[type]} target="_blank" rel="noreferrer">打开链接</a>
          <button className="btn btn-ghost" onClick={async () => {
            try {
              await navigator.clipboard.writeText(links[type]);
              setStatus("链接已复制");
            } catch { setStatus("请选中链接后复制。"); }
          }}>复制链接</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => void change(type, "DELETE")}>撤销链接</button>
        </>}
      </div>
      {links[type] && <input aria-label={type === "publish" ? "只读链接" : "邀请链接"} readOnly
        value={links[type]} onFocus={event => event.target.select()} />}
      <p role="status" className="journal-status">{busy ? "处理中…" : status}</p>
      {type === "invite" ? <p>同行人可以选择景点并提交文字、照片或视频。你可以在分享手账时选入这些记录。</p> :
        <fieldset disabled={busy}>
          <label htmlFor="publication-title">手账标题</label>
          <input id="publication-title" maxLength={100} value={selection.title}
            onChange={event => setSelection({ ...selection, title: event.target.value })} />
          <div className="publication-stops" aria-label="选择发布内容">
            {trip.stops.map(stop => <div key={stop.id}>
              <label className="auto-plan-check"><input type="checkbox" checked={selection.stopIds.includes(stop.id)}
                onChange={event => setSelection({ ...selection, stopIds: toggle(selection.stopIds, stop.id, event.target.checked) })} />
                第 {stop.day} 天 · {stop.name}
              </label>
              {selection.stopIds.includes(stop.id) && <>
                {[...(stop.journalNote ? [{ id: stop.id, text: stop.journalNote }] : []), ...(stop.guestNotes ?? [])].map(note =>
                  <label className="auto-plan-check publication-item" key={note.id}>
                    <input type="checkbox" checked={selection.noteIds.includes(note.id)} onChange={event =>
                      setSelection({ ...selection, noteIds: toggle(selection.noteIds, note.id, event.target.checked) })} />
                    {note.id === stop.id ? "我的记录" : "同行记录"} · {note.text}
                  </label>)}
                {stop.media?.map(item => <label className="auto-plan-check publication-item" key={item.id}>
                  <input type="checkbox" checked={selection.mediaIds.includes(item.id)} onChange={event =>
                    setSelection({ ...selection, mediaIds: toggle(selection.mediaIds, item.id, event.target.checked) })} />
                  {item.name}
                </label>)}
              </>}
            </div>)}
          </div>
          <label htmlFor="publication-cover">封面照片</label>
          <select id="publication-cover" value={images.some(item => item.id === selection.coverId) ? selection.coverId : ""}
            onChange={event => setSelection({ ...selection, coverId: event.target.value || undefined })}>
            <option value="">使用标题封面</option>
            {images.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </fieldset>}
    </dialog>
  </>;
}
