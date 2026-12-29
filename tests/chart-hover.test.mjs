import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

function sourceBetween(start, end) {
  const from = html.indexOf(`    function ${start}(`);
  const to = html.indexOf(`    function ${end}(`, from);
  assert.notEqual(from, -1, `${start} should be present in the application script`);
  assert.notEqual(to, -1, `${start} should come before ${end}`);
  return html.slice(from, to);
}

const { nearestPoint, tipPosition } = new Function(
  sourceBetween("nearestPoint", "tipHtml") + "\nreturn { nearestPoint, tipPosition };"
)();

test("hovering picks the closest point within reach, even in a tight cluster", () => {
  const points = [{ id: "a", x: 100, y: 50 }, { id: "b", x: 106, y: 50 }, { id: "c", x: 112, y: 50 }];
  assert.equal(nearestPoint(points, 107, 52, 14).id, "b");
  assert.equal(nearestPoint(points, 90, 50, 14).id, "a");
  assert.equal(nearestPoint(points, 85, 50, 14), null);
  assert.equal(nearestPoint([], 100, 50, 14), null);
});

test("of two points in the same place, hovering picks the one drawn on top", () => {
  assert.equal(nearestPoint([{ id: "under", x: 10, y: 10 }, { id: "over", x: 10, y: 10 }], 10, 10, 14).id, "over");
});

test("the values stay inside the chart next to any edge", () => {
  const tip = { width: 140, height: 60 };
  const stage = { width: 400 };
  assert.deepEqual(tipPosition({ x: 200, y: 200 }, tip, stage), { left: 130, top: 124 });
  assert.equal(tipPosition({ x: 50, y: 200 }, tip, stage).left, 6);
  assert.equal(tipPosition({ x: 380, y: 200 }, tip, stage).left, 254);
  // No room above: drop below the point instead.
  assert.equal(tipPosition({ x: 200, y: 30 }, tip, stage).top, 46);
});

test("every table row can be matched to its point, but calculated rows stay read-only", () => {
  const tableRowHtml = new Function("escapeHtml", "formatDate", "formatAge", "displayNumber",
    sourceBetween("tableRowHtml", "renderTables") + "\nreturn tableRowHtml;"
  )(String, String, String, () => "15 kg/m²");
  const recorded = tableRowHtml({ id: 7, measuredOn: "2026-09-14" }, "bmi");
  assert.match(recorded, /data-id="7"/);
  assert.match(recorded, /data-row="7"/);
  const calculated = tableRowHtml({ id: "calculated-2026-09-14", measuredOn: "2026-09-14", calculated: true }, "bmi");
  assert.match(calculated, /data-row="calculated-2026-09-14"/);
  assert.doesNotMatch(calculated, /data-id=/);
});

test("all four charts have a marker and a values popup that stay off paper", () => {
  for (const metric of ["length", "weight", "head", "bmi"]) {
    assert.match(html, new RegExp(`class="chart-marker no-print hidden" data-marker="${metric}"`));
    assert.match(html, new RegExp(`class="chart-tip no-print hidden" data-tip="${metric}"`));
  }
});

test("printing starts each table from its newest rows after hovering has scrolled it", () => {
  assert.match(sourceBetween("preparePrint", "finishPrint"), /\.chart-table-wrap"\)\.forEach\(function \(wrap\) \{ wrap\.scrollTop = 0; \}\)/);
});
