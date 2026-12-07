"use client";

import { useRef, useState } from "react";
import { makeAutoPlan, MAX_PLAN_STOPS, planOperations, TRAVEL_INTERESTS, visitMinutes, type Interest } from "@/lib/autoPlan";
import { chengduExample } from "@/lib/chengduExample";
import { editItinerary } from "@/lib/store";
import type { SearchResult, Trip } from "@/lib/types";

function itineraryKey(trip: Trip) {
  return JSON.stringify([trip.days.map(day => [day.id, day.date]), trip.stops.map(stop =>
    [stop.id, stop.name, stop.type, stop.dayId, stop.order, stop.latitude, stop.longitude, stop.planningLocked, stop.visitTime])]);
}

async function search(q: string, plan?: Interest, center?: string): Promise<{
  results: SearchResult[] | null; configured: boolean; choices?: SearchResult[]; center?: SearchResult;
}> {
  const params = new URLSearchParams({ q, ...(plan ? { plan } : {}), ...(center ? { center } : {}) });
  const response = await fetch(`/api/geocode?${params}`);
  if (!response.ok) throw new Error("景点搜索失败");
  return response.json();
}

export function AutoPlan({ trip }: { trip: Trip }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [city, setCity] = useState(trip.stops.find(stop => stop.city)?.city ?? trip.region?.split("·").at(-1)?.trim() ?? "");
  const [choices, setChoices] = useState<SearchResult[]>([]);
  const [center, setCenter] = useState("");
  const [interest, setInterest] = useState<Interest>("classic");
  const [pace, setPace] = useState(3);
  const [locks, setLocks] = useState<Record<string, string>>(() =>
    Object.fromEntries(trip.stops.filter(stop => stop.planningLocked).map(stop => [stop.id, stop.visitTime ?? ""])));
  const [recommend, setRecommend] = useState(true);
  const [preview, setPreview] = useState<{ plan: ReturnType<typeof makeAutoPlan>; key: string } | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  function reset() {
    setPreview(null);
    setStatus("");
  }

  async function generate() {
    reset();
    if (trip.stops.length > MAX_PLAN_STOPS) {
      setStatus("自动规划一次最多处理 100 个景点。");
      return;
    }
    if ((!recommend || !city.trim()) && !trip.stops.length) {
      setStatus("请填写目的地，或先添加想去的景点。");
      return;
    }

    setBusy(true);
    try {
      let candidates: SearchResult[] = [];
      if (recommend && city.trim()) {
        const destination = city.trim();
        const theme = TRAVEL_INTERESTS[interest];
        const resolved = await search(destination, interest, center);
        setChoices(resolved.choices ?? []);
        setCenter(resolved.center?.id ?? "");
        if (resolved.results && resolved.center) {
          candidates = resolved.results;
          setStatus(`目的地为 ${resolved.center.name} · ${resolved.center.country?.split(";")[0] ?? ""}。`);
        } else {
          const general = await search(`${destination}景点`);
          candidates = general.results ?? [];
          if (general.configured && interest !== "classic") {
            const themed = await Promise.allSettled(theme.query.split(" ").map(term => search(`${destination} ${term}`)));
            candidates = [...themed.flatMap(result => result.status === "fulfilled" ? result.value.results ?? [] : []), ...candidates];
          }
          if (candidates.length && !general.configured && chengduExample(destination)) {
            setStatus("本次使用成都示例景点。");
          }
        }
        if (!candidates.length && !trip.stops.length) {
          setStatus(resolved.configured ? "没有搜到这个目的地附近的景点，请试试更具体的城市名。" : "当前可搜索成都示例，其他城市需要配置地图搜索密钥。");
          return;
        }
      }
      const plan = makeAutoPlan(trip, candidates, interest, pace, locks);
      setPreview({ plan, key: itineraryKey(trip) });
    } catch {
      setStatus("景点搜索未完成。可以取消补充推荐，先重排已有景点。");
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!preview || preview.key !== itineraryKey(trip)) {
      setStatus("行程已变更，请重新生成预览。");
      return;
    }
    setBusy(true);
    try {
      await editItinerary(trip.id, planOperations(preview.plan), trip.revision);
      reset();
      dialog.current?.close();
    } catch {
      setStatus("应用未完成，请重新预览后重试。");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button className="btn btn-ghost btn-sm" onClick={() => { reset(); dialog.current?.showModal(); }}>自动规划</button>
    <dialog ref={dialog} className="journal-dialog auto-plan" onCancel={event => { if (busy) event.preventDefault(); }}>
      <div className="journal-dialog-head">
        <h2>自动规划</h2>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => dialog.current?.close()}>关闭</button>
      </div>
      <div className="journal-actions">
        <button className="btn btn-ghost" disabled={busy} onClick={() => void generate()}>预览方案</button>
        {preview && <button className="btn" disabled={busy} onClick={() => void apply()}>应用到行程</button>}
      </div>
      <p className="journal-status" role="status">{busy ? "处理中…" : status}</p>
      <fieldset disabled={busy}>
        <label htmlFor="planner-city">目的地</label>
        <input id="planner-city" value={city} maxLength={35} placeholder="例如成都"
          onChange={event => { setCity(event.target.value); setChoices([]); setCenter(""); reset(); }} />
        {choices.length > 1 && <label>确认目的地
          <select value={center} onChange={event => { setCenter(event.target.value); reset(); }}>
            {choices.map(choice => <option key={choice.id} value={choice.id}>
              {choice.displayName}
            </option>)}
          </select>
        </label>}
        <label htmlFor="planner-interest">出游偏好</label>
        <select id="planner-interest" value={interest}
          onChange={event => { setInterest(event.target.value as Interest); reset(); }}>
          {Object.entries(TRAVEL_INTERESTS).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
        </select>
        <label htmlFor="planner-pace">出游节奏</label>
        <select id="planner-pace" value={pace} onChange={event => { setPace(Number(event.target.value)); reset(); }}>
          <option value={2}>轻松 · 每天约 2 站</option>
          <option value={3}>适中 · 每天约 3 站</option>
          <option value={5}>充实 · 每天约 5 站</option>
        </select>
        <label className="auto-plan-check">
          <input type="checkbox" checked={recommend}
            onChange={event => { setRecommend(event.target.checked); reset(); }} />
          按偏好补充推荐景点
        </label>
        {trip.stops.length > 0 && <details>
          <summary>锁定已有景点</summary>
          {trip.stops.map(stop => <div key={stop.id} className="planner-lock">
            <label className="auto-plan-check">
              <input type="checkbox" checked={Object.hasOwn(locks, stop.id)} onChange={event => {
                const next = { ...locks };
                if (event.target.checked) next[stop.id] = stop.visitTime ?? "";
                else delete next[stop.id];
                setLocks(next);
                reset();
              }} />第 {stop.day} 天 · {stop.name}
            </label>
            {Object.hasOwn(locks, stop.id) && <label>预约时间（可选）
              <input type="time" value={locks[stop.id]} onChange={event => {
                setLocks({ ...locks, [stop.id]: event.target.value });
                reset();
              }} />
            </label>}
          </div>)}
        </details>}
      </fieldset>
      {preview && (
        <section className="auto-plan-preview" aria-label="规划预览">
          <p>新增 {preview.plan.additions.length} 站。已有景点及记录会保留，天数按当前行程。</p>
          {preview.plan.days.map(({ day, stops, kilometers, transitMinutes, conflict }) => (
            <div key={day.id}>
              <strong>第 {day.day} 天 · {day.date}</strong>
              <span>{stops.length > 1 ? `约 ${kilometers.toFixed(1)} 公里 · 交通 ${Math.round(transitMinutes)} 分钟` : ""}</span>
              {stops.length ? <ol>{stops.map(stop => <li key={stop.id}>{stop.name}<small>
                {Object.hasOwn(locks, stop.id) ? ` · 已锁定${locks[stop.id] ? ` ${locks[stop.id]}` : ""}` : ""}
                { ` · 建议停留 ${visitMinutes(stop)} 分钟` }
              </small></li>)}</ol> : <p>自由活动</p>}
              {conflict && <p role="alert">两项预约之间的预计时间不足，请调整。</p>}
            </div>
          ))}
          <small>优先使用已计算的路段距离，其余按地图坐标估算。应用后会重新计算受影响的路线。</small>
        </section>
      )}
    </dialog>
  </>;
}
