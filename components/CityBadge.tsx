import { LandmarkGlyph } from "./LandmarkMarker";
import { stopCity } from "@/lib/cityTheme";
import { landmark } from "@/lib/landmark";
import type { TripStop } from "@/lib/types";

export function CityBadge({ stop }: { stop: Pick<TripStop, "city" | "name" | "type"> }) {
  const city = stopCity(stop);
  const spec = landmark.match(stop.name, stop.type);
  let glyph;
  if (spec.kind === "signature") glyph = <LandmarkGlyph icon={spec.icon} size={25} />;
  else if (city?.symbol === "eiffel") glyph = <i className="city-eiffel" />;
  else if (city?.symbol === "oriental-pearl") glyph = <LandmarkGlyph icon="oriental-pearl" size={25} />;
  else if (city) glyph = city.symbol;
  else glyph = <LandmarkGlyph icon={spec.icon} size={26} />;
  return <span className="city-badge" data-city-theme={city?.id} aria-hidden="true">{glyph}</span>;
}
