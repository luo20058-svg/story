import type { SearchResult } from "./types";

const places: Array<[string, string, number, number, SearchResult["type"]]> = [
  ["宽窄巷子", "青羊区", 30.669, 104.052, "attraction"],
  ["人民公园", "青羊区", 30.660, 104.055, "park"],
  ["成都大熊猫繁育研究基地", "成华区", 30.735, 104.145, "zoo"],
  ["文殊院", "青羊区", 30.674, 104.071, "temple"],
  ["武侯祠", "武侯区", 30.646, 104.047, "temple"],
  ["锦里", "武侯区", 30.647, 104.048, "attraction"],
  ["成都博物馆", "青羊区", 30.657, 104.063, "museum"],
  ["金沙遗址博物馆", "青羊区", 30.681, 104.012, "museum"],
  ["浣花溪公园", "青羊区", 30.657, 104.026, "park"],
  ["成都动物园", "成华区", 30.712, 104.107, "zoo"],
  ["鹤鸣茶社", "青羊区", 30.660, 104.056, "restaurant"],
  ["建设路小吃街", "成华区", 30.669, 104.104, "restaurant"],
];

export function chengduExample(query: string): SearchResult[] | null {
  const compact = query.replace(/\s/g, "");
  if (!/^成都(?:(?:三|3)[天日]游?|旅游|景点)?$/.test(compact)) return null;

  return places.map(([name, district, latitude, longitude, type], index) => ({
    id: `chengdu-example-${index}`,
    name,
    displayName: `${name}，成都${district} · 示例景点`,
    city: "成都",
    country: "中国",
    latitude,
    longitude,
    type,
  }));
}
