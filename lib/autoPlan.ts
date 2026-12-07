import { distance } from "@turf/distance";
import type { SearchResult, StopType, Trip, TripStop } from "./types";

export const TRAVEL_INTERESTS = {
  classic: { label: "经典打卡", query: "景点", types: ["attraction", "scenic", "tower", "temple", "museum"] },
  culture: { label: "人文历史", query: "博物馆 古迹", types: ["museum", "temple"] },
  nature: { label: "自然户外", query: "公园 自然景区", types: ["park", "garden", "mountain", "lake", "forest", "scenic", "river", "beach"] },
  family: { label: "亲子休闲", query: "动物园 公园", types: ["zoo", "park", "garden", "museum"] },
  food: { label: "美食逛街", query: "美食 街区", types: ["restaurant", "attraction"] },
} satisfies Record<string, { label: string; query: string; types: StopType[] }>;

export type Interest = keyof typeof TRAVEL_INTERESTS;
type Stop = SearchResult | TripStop;
export const MAX_PLAN_STOPS = 100;

function key(place: Stop) {
  return place.name.toLowerCase().replace(/\s+/g, "");
}

function priority(place: Stop, interest: Interest) {
  const types: StopType[] = TRAVEL_INTERESTS[interest].types;
  const index = types.indexOf(place.type);
  return index < 0 ? types.length : index;
}

function straight(a: Stop, b: Stop) {
  return distance([a.longitude, a.latitude], [b.longitude, b.latitude]);
}

export function makeAutoPlan(trip: Trip, candidates: SearchResult[], interest: Interest, stopsPerDay: number, locks: Record<string, string> = {}) {
  const existing = new Set(trip.stops.map(key));
  const nearby = [...candidates].sort((a, b) => priority(a, interest) - priority(b, interest));
  const slots = Math.max(0, Math.min(MAX_PLAN_STOPS, trip.days.length * stopsPerDay) - trip.stops.length);
  const additions: SearchResult[] = [];
  for (const candidate of nearby) {
    if (additions.length >= slots) break;
    const name = key(candidate);
    if (existing.has(name)) continue;
    additions.push(candidate);
    existing.add(name);
  }

  const fixed = trip.stops.filter(stop => Object.hasOwn(locks, stop.id));
  const remaining: Stop[] = [...trip.stops.filter(stop => !Object.hasOwn(locks, stop.id)), ...additions];
  const days = trip.days.map(day => ({
    day,
    stops: fixed.filter(stop => stop.dayId === day.id).sort((a, b) =>
      (locks[a.id] || "24:00").localeCompare(locks[b.id] || "24:00") || a.order - b.order) as Stop[],
    kilometers: 0,
    transitMinutes: 0,
    conflict: false,
  }));
  const total = remaining.length + fixed.length;
  const usedDays = fixed.length ? days.length : Math.min(total, days.length);
  if (!usedDays) return { days, additions, locks };

  const known = new Map<string, { kilometers: number; minutes?: number }>();
  for (const leg of trip.segments) {
    if (leg.distance !== undefined && Number.isFinite(leg.distance) &&
        leg.distance >= 0 && leg.routeInfo?.quality === "routed") {
      known.set(`${leg.fromStopId}:${leg.toStopId}`, { kilometers: leg.distance / 1000, minutes: leg.duration === undefined ? undefined : leg.duration / 60 });
    }
  }
  const cost = (from: Stop, to: Stop) =>
    known.get(`${from.id}:${to.id}`)?.kilometers ?? straight(from, to) * 1.25;
  const active = days.slice(0, usedDays);
  const capacity = active.map((entry, i) =>
    Math.max(entry.stops.length, Math.floor(total / usedDays) + Number(i < total % usedDays)));

  remaining.sort((a, b) => priority(a, interest) - priority(b, interest));
  if (!fixed.length) {
    days[0].stops.push(remaining.shift()!);
    for (let i = 1; i < usedDays; i++) {
      const separation = (point: Stop) => Math.min(...days.slice(0, i).map(day => straight(day.stops[0], point)));
      const farthest = remaining.reduce((best, point, j) => separation(point) > separation(remaining[best]) ? j : best, 0);
      days[i].stops.push(remaining.splice(farthest, 1)[0]);
    }
  }

  while (remaining.length) {
    let best = { cost: Infinity, day: 0, position: 0, stop: 0 };
    for (const [i, entry] of days.slice(0, usedDays).entries()) {
      if (entry.stops.length >= capacity[i]) continue;
      for (const [j, point] of remaining.entries()) {
        for (let p = 0; p <= entry.stops.length; p++) {
          const before = entry.stops[p - 1];
          const after = entry.stops[p];
          const extra = (!before && !after ? 0.25 : 0) + (before ? cost(before, point) : 0) + (after ? cost(point, after) : 0) -
            (before && after ? cost(before, after) : 0);
          if (extra < best.cost) best = { cost: extra, day: i, position: p, stop: j };
        }
      }
    }
    days[best.day].stops.splice(best.position, 0, remaining.splice(best.stop, 1)[0]);
  }

  for (const entry of days) {
    let finish = 0;
    let previous: Stop | undefined;
    for (const stop of entry.stops) {
      if (previous) {
        const kilometers = cost(previous, stop);
        const minutes = known.get(`${previous.id}:${stop.id}`)?.minutes ?? kilometers * 60 / 25;
        entry.kilometers += kilometers;
        entry.transitMinutes += minutes;
        if (finish) finish += minutes;
      }
      const time = locks[stop.id];
      if (time) {
        const [hour, minute] = time.split(":").map(Number);
        const reserved = hour * 60 + minute;
        entry.conflict ||= finish > reserved;
        finish = reserved;
      }
      if (finish || time) finish += visitMinutes(stop);
      previous = stop;
    }
  }
  return { days, additions, locks };
}

export function visitMinutes(stop: Stop) {
  if (stop.type === "museum" || stop.type === "zoo") return 90;
  if (stop.type === "hotel" || stop.type === "station" || stop.type === "airport") return 30;
  return 60;
}

export function planOperations(plan: ReturnType<typeof makeAutoPlan>) {
  return plan.days.flatMap(({ day, stops }) => stops.map((place, position) =>
    "dayId" in place ? { op: "move_stop", stopId: place.id, targetDayId: day.id, position,
      visitTime: plan.locks[place.id] || null, planningLocked: Object.hasOwn(plan.locks, place.id) }
      : { op: "add_stop", place, dayId: day.id, position }));
}
