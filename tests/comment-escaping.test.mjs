import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const escapeSource = html.slice(html.indexOf("    var escapeHtml = "), html.indexOf("    async function apiFetch("));
const rowSource = html.slice(html.indexOf("    function tableRowHtml("), html.indexOf("    function renderTables("));
const tableRowHtml = new Function("formatDate", "formatAge", "displayNumber",
  escapeSource + rowSource + "\nreturn tableRowHtml;"
)(String, String, () => "12 kg");

test("comments in the chart tables are shown as text, never run as HTML", () => {
  const row = tableRowHtml({ id: 1, measuredOn: "2026-09-14", comments: '"><img src=x onerror=alert(1)> Tom & Jo' }, "weight");
  assert.doesNotMatch(row, /<img/);
  assert.ok(row.endsWith(">&quot;&gt;&lt;img src=x onerror=alert(1)&gt; Tom &amp; Jo</td></tr>"), row);
});

test("calculated rows keep their tag", () => {
  const row = tableRowHtml({ id: "calculated-2026-09-14", measuredOn: "2026-09-14", comments: "Calculated from length + weight", calculated: true }, "bmi");
  assert.match(row, /<span class="calculated-tag">Calculated<\/span><\/td><\/tr>$/);
});
