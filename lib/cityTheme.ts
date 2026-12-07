import type { Trip, TripStop } from "./types";

const cities = [
  { id: "chengdu", match: /成都|chengdu|大熊猫|宽窄巷子|武侯祠/i, symbol: "🐼" },
  { id: "hangzhou", match: /杭州|hangzhou|西湖|灵隐/i, symbol: "🛶" },
  { id: "paris", match: /巴黎(?!人)|\bparis\b|埃菲尔铁塔|卢浮宫|eiffel|louvre/i, symbol: "eiffel" },
  { id: "shanghai", match: /上海|shanghai|东方明珠|外滩/i, symbol: "oriental-pearl" },
  { id: "beijing", match: /北京|beijing|故宫|天坛/i, symbol: "🏯" },
  { id: "tokyo", match: /东京|東京|tokyo|浅草|淺草|晴空塔/i, symbol: "🗼" },
  { id: "kyoto", match: /京都|kyoto|伏见稻荷|伏見稲荷|清水寺/i, symbol: "⛩️" },
  { id: "london", match: /伦敦|倫敦|london|大本钟|big ben/i, symbol: "🕰️" },
  { id: "new-york", match: /纽约|紐約|new york|自由女神|statue of liberty/i, symbol: "🗽" },
  { id: "changsha", match: /长沙|長沙|changsha|橘子洲|岳麓/i, symbol: "🍊" },
] as const;

export function stopCity(stop: Pick<TripStop, "city" | "name">) {
  return cities.find(city => city.match.test(stop.city ?? "")) ??
    cities.find(city => city.match.test(stop.name));
}

export function tripCity(trip: Pick<Trip, "name" | "region" | "stops">) {
  const explicit = cities.find(city => city.match.test(trip.region ?? "") || city.match.test(trip.name));
  if (explicit) return explicit;
  const counts = new Map<(typeof cities)[number], number>();
  for (const stop of trip.stops) {
    const city = stopCity(stop);
    if (city) counts.set(city, (counts.get(city) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}
