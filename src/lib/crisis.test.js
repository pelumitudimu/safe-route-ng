import { describe, expect, test } from "bun:test";
import { latestIncident } from "./crisis";
import { nearestCity } from "./emergency-contacts";
import { CRISIS_GUIDES, guideFor } from "./crisis-guides";

describe("crisis response", () => {
  test("shows the newest available report, regardless of input order", () => {
    const reports = [
      { id: "older", created_at: "2026-09-22T12:00:00Z" },
      { id: "latest", created_at: "2026-09-23T12:00:00Z" },
      { id: "oldest", created_at: "2026-09-20T12:00:00Z" },
    ];
    expect(latestIncident(reports, Date.parse("2026-09-23T15:00:00Z"))?.id).toBe("latest");
  });
  test("future-dated and invalid reports cannot become the latest incident", () => {
    expect(latestIncident([
      { id: "future", created_at: "2026-09-24T12:00:00Z" },
      { id: "invalid", created_at: "not a date" },
    ], Date.parse("2026-09-23T15:00:00Z"))).toBeUndefined();
  });
  test("no available reports returns an empty state", () => {
    expect(latestIncident([])).toBeUndefined();
  });
  test("Abuja location selects Abuja emergency contacts", () => {
    expect(nearestCity(9.0765, 7.3986).city).toBe("Abuja");
  });
  test("Lagos location selects Lagos emergency contacts", () => {
    expect(nearestCity(6.5244, 3.3792).city).toBe("Lagos");
  });
  test("a fire crisis selects the fire-specific guide", () => {
    expect(guideFor("fire")).toBe(CRISIS_GUIDES.fire);
    expect(guideFor("fire")).not.toBe(guideFor(null));
  });
  test("an uncategorized crisis uses the general guide", () => {
    expect(guideFor("other")).toBe(guideFor(null));
  });
});