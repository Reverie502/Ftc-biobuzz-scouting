import { aggregateTeams, formatRecordText, loadRecords, makeRecord, saveRecords } from "./storage.js";
import { downloadXlsx } from "./xlsx.js";

const form = document.querySelector("#scout-form");
const status = document.querySelector("#live-status");
const recentBody = document.querySelector("#recent-body");
const teamsBody = document.querySelector("#teams-body");
const compareContent = document.querySelector("#comparison-content");
const selectedTeams = new Set();
let records = [];
let storageReady = true;

const setStatus = (message, isError = false) => {
  status.textContent = message;
  status.classList.toggle("is-error", isError);
};

try {
  records = loadRecords();
} catch (error) {
  storageReady = false;
  setStatus(`Could not read saved scouting data: ${error.message}`, true);
}

const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const formatNumber = (value) => value === null || value === undefined ? "—" : String(value);
const formatTeamName = (team) => team.teamName ? `${team.teamNumber} · ${team.teamName}` : team.teamNumber;
const newestFirst = (items) => [...items].sort((a, b) => b.savedAt.localeCompare(a.savedAt));

function persist(nextRecords, message) {
  if (!storageReady) {
    setStatus("Saving is disabled because the existing browser data could not be read.", true);
    return false;
  }
  try {
    saveRecords(nextRecords);
  } catch (error) {
    setStatus(`Could not save this observation: ${error.message}`, true);
    return false;
  }
  records = nextRecords;
  setStatus(message);
  render();
  return true;
}

function setView(viewName) {
  document.querySelectorAll(".view-panel").forEach((panel) => {
    panel.hidden = panel.id !== `view-${viewName}`;
  });
  document.querySelectorAll(".nav-button").forEach((button) => {
    const isCurrent = button.dataset.view === viewName;
    button.classList.toggle("is-current", isCurrent);
    if (isCurrent) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (viewName === "teams") renderTeams();
  if (viewName === "compare") renderComparison();
}

function clearForm() {
  form.reset();
  form.elements.recordId.value = "";
  document.querySelector("#save-button").textContent = "Save observation";
}

function openRecord(record) {
  clearForm();
  for (const name of ["event", "teamNumber", "teamName", "match", "alliance", "scout", "autoPoints", "autoConsistency", "matchPoints", "cycles", "endgame", "penalties", "notes"]) {
    form.elements[name].value = record[name] ?? "";
  }
  form.elements.autoMobility.checked = record.autoMobility;
  form.elements.autoPark.checked = record.autoPark;
  form.querySelectorAll('input[name="capabilities"]').forEach((checkbox) => {
    checkbox.checked = record.capabilities.includes(checkbox.value);
  });
  form.elements.recordId.value = record.id;
  document.querySelector("#save-button").textContent = "Update observation";
  setView("scout");
  form.elements.teamNumber.focus();
  setStatus(`Editing team ${record.teamNumber}, match ${record.match}.`);
}

function cell(row, value, className = "") {
  const td = element("td", className, value);
  row.append(td);
  return td;
}

function actionButton(label, action, id, danger = false) {
  const button = element("button", `row-action${danger ? " is-danger" : ""}`, label);
  button.type = "button";
  button.dataset.action = action;
  button.dataset.recordId = id;
  return button;
}

function renderRecent() {
  recentBody.replaceChildren();
  const recent = newestFirst(records).slice(0, 6);
  document.querySelector("#record-count").textContent = `${records.length} ${records.length === 1 ? "observation" : "observations"}`;
  document.querySelector("#recent-empty").classList.toggle("is-visible", recent.length === 0);

  for (const record of recent) {
    const row = document.createElement("tr");
    const teamCell = cell(row, "");
    teamCell.append(element("span", "team-primary", record.teamNumber));
    if (record.teamName) teamCell.append(element("span", "team-secondary", record.teamName));
    cell(row, `${record.event} · ${record.match}${record.alliance ? ` · ${record.alliance}` : ""}`);
    cell(row, formatNumber(record.autoPoints));
    cell(row, formatNumber(record.matchPoints));
    cell(row, record.endgame || "—");
    const actions = cell(row, "", "action-column");
    const actionGroup = element("div", "row-actions");
    actionGroup.append(actionButton("Copy", "copy", record.id), actionButton("Edit", "edit", record.id), actionButton("Delete", "delete", record.id, true));
    actions.append(actionGroup);
    recentBody.append(row);
  }
}

function renderTeams() {
  const allTeams = aggregateTeams(records);
  const availableKeys = new Set(allTeams.map((team) => team.key));
  for (const key of selectedTeams) {
    if (!availableKeys.has(key)) selectedTeams.delete(key);
  }
  const query = document.querySelector("#team-search").value.trim().toLowerCase();
  const teams = allTeams.filter((team) => {
    const searchable = `${team.teamNumber} ${team.teamName} ${team.event}`.toLowerCase();
    return searchable.includes(query);
  });
  teamsBody.replaceChildren();
  document.querySelector("#teams-empty").classList.toggle("is-visible", teams.length === 0);
  document.querySelector("#team-count").textContent = `${teams.length} ${teams.length === 1 ? "team" : "teams"}`;
  document.querySelector("#export-button").disabled = records.length === 0 || !storageReady;

  for (const team of teams) {
    const row = document.createElement("tr");
    const selectCell = cell(row, "");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "compare-check";
    checkbox.checked = selectedTeams.has(team.key);
    checkbox.setAttribute("aria-label", `Compare team ${formatTeamName(team)} at ${team.event}`);
    checkbox.dataset.teamKey = team.key;
    selectCell.append(checkbox);
    const teamCell = cell(row, "");
    teamCell.append(element("span", "team-primary", formatTeamName(team)));
    cell(row, team.event);
    cell(row, String(team.observations.length));
    cell(row, formatNumber(team.averageAuto));
    cell(row, formatNumber(team.averageMatch));
    cell(row, [...team.capabilityCounts.keys()].slice(0, 4).join(", ") || "—", "capability-summary");
    const latestCell = cell(row, "", "action-column");
    latestCell.append(actionButton("Edit latest", "edit", team.latest.id));
    teamsBody.append(row);
  }
  document.querySelector("#compare-count").textContent = String(selectedTeams.size);
}

function renderComparison() {
  const allTeams = aggregateTeams(records);
  const teams = allTeams.filter((team) => selectedTeams.has(team.key));
  const empty = document.querySelector("#compare-empty");
  const ready = teams.length >= 2;
  empty.classList.toggle("is-visible", !ready);
  compareContent.replaceChildren();
  if (!ready) {
    empty.querySelector("p").textContent = teams.length === 1 ? "Choose one more team." : "No teams selected.";
    empty.querySelector("span:not(.empty-rule)").textContent = teams.length === 1
      ? "Select at least two teams from the Teams tab to compare potential partners."
      : "Choose two or more teams from the Teams tab to compare potential partners.";
    return;
  }

  const comparison = document.createElement("table");
  comparison.className = "comparison-table table-wrap";
  const thead = document.createElement("thead");
  const header = document.createElement("tr");
  header.append(element("th", "", "Observation"));
  teams.forEach((team) => header.append(element("th", "", formatTeamName(team))));
  thead.append(header);
  const tbody = document.createElement("tbody");

  const metrics = [
    ["Scouted matches", (team) => String(team.observations.length)],
    ["Average auto points", (team) => formatNumber(team.averageAuto)],
    ["Average match points", (team) => formatNumber(team.averageMatch)],
    ["Average cycles", (team) => formatNumber(team.averageCycles)],
    ["Auto consistency (1–5)", (team) => formatNumber(team.averageConsistency)],
    ["Endgame completed", (team) => `${team.observations.filter((record) => record.endgame === "Complete").length} / ${team.observations.length}`],
  ];
  const capabilities = [...new Set(teams.flatMap((team) => [...team.capabilityCounts.keys()]))].sort();
  metrics.push(...capabilities.map((name) => [
    `Capability · ${name}`,
    (team) => `${team.capabilityCounts.get(name) ?? 0} / ${team.observations.length}`,
  ]));

  for (const [label, valueFor] of metrics) {
    const row = document.createElement("tr");
    if (label.startsWith("Capability · ")) row.classList.add("capability-row");
    const labelCell = element("td", "metric-label", label);
    row.append(labelCell);
    teams.forEach((team) => row.append(element("td", "", valueFor(team))));
    tbody.append(row);
  }

  comparison.append(thead, tbody);
  compareContent.append(comparison);
  const notes = element("div", "comparison-note-grid");
  for (const team of teams) {
    const note = element("article", "note-card");
    note.append(element("span", "team-primary", formatTeamName(team)));
    note.append(element("span", "team-secondary", `${team.event} · latest match ${team.latest.match}`));
    note.append(element("p", "", team.latest.notes || "No written notes yet."));
    notes.append(note);
  }
  compareContent.append(notes);
  document.querySelector("#compare-count").textContent = String(selectedTeams.size);
}

function render() {
  renderRecent();
  renderTeams();
  document.querySelector("#compare-count").textContent = String(selectedTeams.size);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!storageReady) {
    setStatus("Saving is disabled until the existing browser data can be read.", true);
    return;
  }
  const fields = new FormData(form);
  const capabilities = [...form.querySelectorAll('input[name="capabilities"]:checked')].map((checkbox) => checkbox.value);
  const existingId = fields.get("recordId");
  const existing = records.find((record) => record.id === existingId);
  const data = Object.fromEntries(fields.entries());
  data.capabilities = capabilities;
  data.autoMobility = form.elements.autoMobility.checked;
  data.autoPark = form.elements.autoPark.checked;
  try {
    const record = makeRecord(data, existing?.id, new Date().toISOString());
    const next = existing
      ? records.map((item) => item.id === existing.id ? record : item)
      : [record, ...records];
    if (persist(next, `${existing ? "Updated" : "Saved"} team ${record.teamNumber}, match ${record.match}.`)) clearForm();
  } catch (error) {
    setStatus(error.message, true);
  }
});

document.querySelector("#clear-form").addEventListener("click", () => {
  clearForm();
  setStatus("Form cleared.");
});

document.querySelectorAll(".nav-button").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelectorAll("[data-go-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.goView));
});

document.querySelector("#team-search").addEventListener("input", renderTeams);

teamsBody.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".compare-check");
  if (!checkbox) return;
  if (checkbox.checked) selectedTeams.add(checkbox.dataset.teamKey);
  else selectedTeams.delete(checkbox.dataset.teamKey);
  renderTeams();
  renderComparison();
});

document.body.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const record = records.find((item) => item.id === button.dataset.recordId);
  if (!record) return;

  if (button.dataset.action === "edit") openRecord(record);
  if (button.dataset.action === "copy") {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser context.");
      await navigator.clipboard.writeText(formatRecordText(record));
      setStatus(`Copied team ${record.teamNumber}, match ${record.match} to the clipboard.`);
    } catch (error) {
      setStatus(`Could not copy this observation: ${error.message}`, true);
    }
  }
  if (button.dataset.action === "delete") {
    if (!window.confirm(`Delete the observation for team ${record.teamNumber}, match ${record.match}?`)) return;
    const next = records.filter((item) => item.id !== record.id);
    if (persist(next, `Deleted team ${record.teamNumber}, match ${record.match}.`)) {
      if (form.elements.recordId.value === record.id) clearForm();
    }
  }
});

document.querySelector("#export-button").addEventListener("click", () => {
  if (!records.length || !storageReady) return;
  try {
    downloadXlsx(records);
    setStatus(`Downloaded an Excel sheet with ${records.length} ${records.length === 1 ? "observation" : "observations"}.`);
  } catch (error) {
    setStatus(`Could not create the Excel sheet: ${error.message}`, true);
  }
});

render();
