import test from "node:test";
import assert from "node:assert/strict";
import { createXlsxBytes } from "../public/xlsx.js";

function readStoredZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const files = new Map();
  let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const size = view.getUint32(offset + 18, true);
    const name = decoder.decode(bytes.subarray(offset + 30, offset + 30 + nameLength));
    const start = offset + 30 + nameLength + extraLength;
    files.set(name, decoder.decode(bytes.subarray(start, start + size)));
    offset = start + size;
  }
  return files;
}

test("XLSX export creates a valid workbook package with escaped record content", () => {
  const bytes = createXlsxBytes([{
    event: "North & South",
    teamNumber: "12345",
    teamName: "Gear <Cats>",
    match: 8,
    alliance: "Blue",
    scout: "DT",
    autoPoints: 12,
    autoConsistency: 4,
    autoMobility: true,
    autoPark: false,
    matchPoints: 78,
    cycles: 5,
    endgame: "Complete",
    penalties: 0,
    capabilities: ["Floor pickup"],
    notes: "Reliable & quick",
    savedAt: "2026-01-01T10:00:00.000Z",
  }]);

  assert.equal(new DataView(bytes.buffer).getUint32(0, true), 0x04034b50);
  const files = readStoredZip(bytes);
  assert.ok(files.has("[Content_Types].xml"));
  assert.ok(files.has("xl/workbook.xml"));
  assert.ok(files.has("xl/worksheets/sheet1.xml"));
  assert.match(files.get("xl/worksheets/sheet1.xml"), /North &amp; South/);
  assert.match(files.get("xl/worksheets/sheet1.xml"), /Gear &lt;Cats&gt;/);
  assert.match(files.get("xl/worksheets/sheet1.xml"), /Reliable &amp; quick/);
  assert.match(files.get("xl/worksheets/sheet1.xml"), /<v>78<\/v>/);
});
