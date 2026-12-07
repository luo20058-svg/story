import { distance } from "@turf/distance";
import { searchPlacesDetailed } from "../geocode";
import type { Interest } from "../autoPlan";

const terms: Record<Interest, string[]> = {
  classic: ["museum", "monument", "park"],
  culture: ["museum", "monument", "historic site"],
  nature: ["park", "garden", "nature reserve"],
  family: ["zoo", "aquarium", "park"],
  food: ["restaurant", "market", "food hall"],
};

export async function destinationSearch(query: string, interest: Interest, centerId: string | null) {
  const resolved = await searchPlacesDetailed({ query, limit: 10 });
  const choices = resolved.candidates.filter(place => place.type === "city" && place.countryCode)
    .filter((place, i, all) => !all.slice(0, i).some(prior => prior.type === "city" &&
      prior.countryCode === place.countryCode &&
      distance([prior.longitude, prior.latitude], [place.longitude, place.latitude]) < 15));
  const center = choices.find(place => place.id === centerId) ?? choices[0];
  if (!center || center.countryCode === "CN") return { choices, center, results: null };
  const localizedCity = center.aliases?.["name:en"] || center.city || center.name;
  const results = [];
  for (const term of terms[interest]) {
    const result = await searchPlacesDetailed({
      query: `${term} ${localizedCity}`, countryCode: center.countryCode,
      near: { latitude: center.latitude, longitude: center.longitude }, limit: 8,
    });
    results.push(...result.candidates.filter(place =>
      place.type !== "city" && place.countryCode === center.countryCode &&
      distance([place.longitude, place.latitude], [center.longitude, center.latitude]) <= 35));
  }
  return { choices, center, results };
}
