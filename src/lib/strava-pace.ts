// Les données Strava sont en mètres, secondes et mètres/seconde, jamais en m.ss.
type StravaPaceInput = {
  distance?: unknown;
  moving_time?: unknown;
  elapsed_time?: unknown;
  average_speed?: unknown;
  workout_type?: unknown;
};

function positive(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Une seule règle pour la synchro, les cartes Strava et les comparaisons. */
export function stravaPaceSecPerKm(activity: StravaPaceInput): number | null {
  const metres = positive(activity.distance);
  const moving = positive(activity.moving_time);
  const elapsed = positive(activity.elapsed_time);
  const speed = positive(activity.average_speed);
  // La vitesse moyenne fournie par Strava est la référence pour son allure.
  if (speed) return Math.round(1000 / speed);
  if (metres && moving) return Math.round((moving * 1000) / metres);
  return metres && elapsed ? Math.round((elapsed * 1000) / metres) : null;
}

// Ne lire que les mesures utiles du JSON, sans tracé GPS ni autres données brutes.
export const runPaceFields =
  "pace_sec_per_km,source,distance:raw_extraction->>distance,moving_time:raw_extraction->>moving_time,elapsed_time:raw_extraction->>elapsed_time,average_speed:raw_extraction->>average_speed,workout_type:raw_extraction->>workout_type";

export type SavedPaceRow = StravaPaceInput & { source: string; pace_sec_per_km: number | null };

export function savedPaceSecPerKm(row: SavedPaceRow): number | null {
  // Les anciennes synchros incluaient parfois les pauses. Garder la valeur
  // enregistrée si l'activité d'origine n'a pas été conservée.
  return row.source === "strava"
    ? (stravaPaceSecPerKm(row) ?? row.pace_sec_per_km)
    : row.pace_sec_per_km;
}
