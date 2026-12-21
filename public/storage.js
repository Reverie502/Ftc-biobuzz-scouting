export const RECORDS_KEY = "alliance-scout.records.v1";

const optionalNumber = (value) => {
  if (value === "" || value === null || value === undefined) return "";
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error("Performance values must be non-negative numbers.");
  return parsed;
};

const createId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `record-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export function makeRecord(data, id = createId(), savedAt = new Date().toISOString()) {
  const teamNumber = String(data.teamNumber ?? "").trim();
  const event = String(data.event ?? "").trim();
  const match = Number(data.match);

  if (!event) throw new Error("Add an event name before saving.");
  if (!teamNumber) throw new Error("Add a team number before saving.");
  if (!Number.isInteger(match) || match < 1) throw new Error("Match must be a whole number greater than zero.");

  return {
    id,
    savedAt,
    event,
    teamNumber,
    teamName: String(data.teamName ?? "").trim(),
    match,
    alliance: String(data.alliance ?? ""),
    scout: String(data.scout ?? "").trim(),
    capabilities: [...new Set((data.capabilities ?? []).map(String).filter(Boolean))],
    autoPoints: optionalNumber(data.autoPoints),
    autoConsistency: optionalNumber(data.autoConsistency),
    matchPoints: optionalNumber(data.matchPoints),
    cycles: optionalNumber(data.cycles),
    endgame: String(data.endgame ?? ""),
    autoMobility: Boolean(data.autoMobility),
    autoPark: Boolean(data.autoPark),
    penalties: optionalNumber(data.penalties),
    notes: String(data.notes ?? "").trim(),
  };
}

export function loadRecords(storage = globalThis.localStorage) {
  const saved = storage.getItem(RECORDS_KEY);
  if (saved === null) return [];
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error("Saved scouting data has an unexpected format.");
  return parsed.map((record) => {
    if (!record || typeof record !== "object" || !record.id) {
      throw new Error("A saved scouting record is invalid. Export your data before clearing browser storage.");
    }
    return makeRecord(record, String(record.id), String(record.savedAt ?? ""));
  });
}

export function saveRecords(records, storage = globalThis.localStorage) {
  storage.setItem(RECORDS_KEY, JSON.stringify(records));
}

const average = (records, field) => {
  const values = records.map((record) => record[field]).filter((value) => value !== "" && Number.isFinite(value));
  if (!values.length) return null;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
};

export function aggregateTeams(records) {
  const groups = new Map();
  for (const record of records) {
    const key = `${record.event}\u001f${record.teamNumber}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }

  return [...groups.values()].map((observations) => {
    const latest = [...observations].sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0];
    const capabilityCounts = new Map();
    observations.forEach((record) => record.capabilities.forEach((capability) => {
      capabilityCounts.set(capability, (capabilityCounts.get(capability) ?? 0) + 1);
    }));
    return {
      key: `${latest.event}\u001f${latest.teamNumber}`,
      event: latest.event,
      teamNumber: latest.teamNumber,
      teamName: observations.map((record) => record.teamName).find(Boolean) ?? "",
      observations,
      latest,
      averageAuto: average(observations, "autoPoints"),
      averageMatch: average(observations, "matchPoints"),
      averageCycles: average(observations, "cycles"),
      averageConsistency: average(observations, "autoConsistency"),
      capabilityCounts,
    };
  }).sort((a, b) => a.event.localeCompare(b.event) || a.teamNumber.localeCompare(b.teamNumber, undefined, { numeric: true }));
}

const noted = (value) => value === "" || value === null || value === undefined ? "Not recorded" : String(value);

export function formatRecordText(record) {
  const team = [record.teamNumber, record.teamName].filter(Boolean).join(" · ");
  const capabilities = record.capabilities.length ? record.capabilities.join(", ") : "None noted";
  const consistency = record.autoConsistency === "" ? "Not recorded" : `${record.autoConsistency}/5`;
  const lines = [
    `${team} — ${record.event}`,
    `Match ${record.match}${record.alliance ? ` · ${record.alliance} alliance` : ""}${record.scout ? ` · scouted by ${record.scout}` : ""}`,
    `Auto: ${noted(record.autoPoints)} pts · consistency ${consistency} · mobility ${record.autoMobility ? "yes" : "no"} · park ${record.autoPark ? "yes" : "no"}`,
    `Match: ${noted(record.matchPoints)} pts · ${noted(record.cycles)} cycles · endgame ${noted(record.endgame)} · penalties ${noted(record.penalties)}`,
    `Capabilities: ${capabilities}`,
    `Notes: ${record.notes || "None"}`,
  ];
  return lines.join("\n");
}
