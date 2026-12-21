import test from "node:test";
import assert from "node:assert/strict";
import { aggregateTeams, formatRecordText, loadRecords, makeRecord, saveRecords } from "../public/storage.js";

const observation = (overrides = {}) => makeRecord({
  event: "Northside",
  teamNumber: "12345",
  teamName: "Gear Cats",
  match: 4,
  capabilities: ["Drive", "Launch yellow Pollen", "Launch red Nectar", "Launch blue Nectar", "Drive"],
  autoPoints: "12",
  matchPoints: "78",
  notes: "Quick and consistent.",
  ...overrides,
}, overrides.id ?? "record-1", overrides.savedAt ?? "2026-01-01T10:00:00.000Z");

test("makeRecord normalizes form values and rejects invalid required fields", () => {
  const record = observation({ event: "  Northside  ", teamNumber: " 12345 ", match: "4", autoMobility: true });
  assert.equal(record.event, "Northside");
  assert.equal(record.teamNumber, "12345");
  assert.equal(record.match, 4);
  assert.equal(record.autoPoints, 12);
  assert.deepEqual(record.capabilities, ["Drive", "Launch yellow Pollen", "Launch red Nectar", "Launch blue Nectar"]);
  assert.throws(() => makeRecord({ event: "", teamNumber: "12345", match: 1 }), /event name/);
  assert.throws(() => makeRecord({ event: "Northside", teamNumber: "12345", match: 0 }), /whole number/);
  assert.throws(() => makeRecord({ event: "Northside", teamNumber: "12345", match: 1, autoPoints: "-2" }), /non-negative/);
});

test("records persist and reload using the browser storage contract", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const records = [observation()];
  saveRecords(records, storage);
  assert.deepEqual(loadRecords(storage), records);
});

test("team aggregates stay event-specific and average only recorded performance", () => {
  const teams = aggregateTeams([
    observation(),
    observation({ id: "record-2", match: 5, autoPoints: "", matchPoints: "60", savedAt: "2026-01-01T11:00:00.000Z" }),
    observation({ id: "record-3", event: "Finals", match: 1, teamName: "", matchPoints: "90" }),
  ]);
  assert.equal(teams.length, 2);
  const qualifier = teams.find((team) => team.event === "Northside");
  const final = teams.find((team) => team.event === "Finals");
  assert.equal(qualifier.observations.length, 2);
  assert.equal(qualifier.averageAuto, 12);
  assert.equal(qualifier.averageMatch, 69);
  assert.equal(qualifier.latest.match, 5);
  assert.equal(final.observations.length, 1);
});

test("copy summary includes robot observations and notes as readable text", () => {
  const summary = formatRecordText(observation({ alliance: "Blue", scout: "DT", autoMobility: true }));
  assert.match(summary, /12345 · Gear Cats — Northside/);
  assert.match(summary, /Match 4 · Blue alliance · scouted by DT/);
  assert.match(summary, /Launch yellow Pollen, Launch red Nectar, Launch blue Nectar/);
  assert.match(summary, /Quick and consistent\./);
});
