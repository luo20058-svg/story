import type { Trip } from "./types";

export function journalStops(trip: Trip) {
  return [...trip.stops].sort((a, b) => a.day - b.day || a.order - b.order);
}
