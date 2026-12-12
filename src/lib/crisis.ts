import type { Incident } from "@/lib/safety";

/** Use report time, not array order, and do not label a future-dated report as latest. */
export function latestIncident(incidents: Incident[], now = Date.now()): Incident | undefined {
  return incidents.filter((incident) => {
    const time = Date.parse(incident.created_at);
    return Number.isFinite(time) && time <= now;
  }).reduce<Incident | undefined>((latest, incident) =>
    !latest || Date.parse(incident.created_at) > Date.parse(latest.created_at) ? incident : latest, undefined);
}