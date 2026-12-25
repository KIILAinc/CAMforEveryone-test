// node --import tsx --test assessment.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { assess } = require("./lib/assessment.ts");
const { validate, opFor, regions } = require("./lib/cam.ts");
const { practice, stops } = require("./app/tour.tsx");
const { preview } = require("./lib/keep.ts");
const target = require("./target.json");
const fresh = () => structuredClone(target);
test("practice has three usable circles and is distinct from the timed job", () => {
  const sample = structuredClone(practice);
  assert.deepEqual(
    regions(sample.shapes).map((x) => x.id),
    ["A", "B", "C"],
  );
  for (const stop of stops) {
    if (stop.action === "tool")
      sample.ops[["A", "B", "C"][stop.lesson - 1]] = opFor(
        stop.value,
        sample.t,
      );
    if (stop.action === "depth") sample.ops.C.depth = 4;
    validate(sample);
    preview({ ...sample });
    assert.equal(assess(sample).complete, false);
  }
  assert.equal(preview(sample).routes.length, 1);
  assert.deepEqual(
    Object.values(sample.ops).map((o) => [o.type, o.depth]),
    [
      ["cut", 24],
      ["keep", 24],
      ["pocket", 4],
    ],
  );
});
test("only the complete combination passes, independently of names or order", () => {
  const job = { ...target, ops: {} };
  for (const [id, op] of Object.entries(target.ops).reverse()) {
    assert.equal(assess(job).complete, false);
    job.ops[id] = opFor(op.type, 24, op.depth);
    validate(job);
  }
  assert.equal(assess(job).complete, true);
});
test("incorrect depth, type, tabs and position are tied to the affected regions", () => {
  const j = fresh();
  j.ops["A+B"].depth = 5.1;
  j.ops["A+C"] = opFor("pocket", 24);
  j.ops.P1.tabs = true;
  j.shapes[4].points[0][0] += 0.1;
  const r = assess(j);
  assert.equal(r.complete, false);
  assert.deepEqual(
    r.checks.filter((c) => !c.correct).map((c) => c.mark),
    ["A", "B", "C", "E"],
  );
  assert.match(r.checks[0].problems[0], /5.1 mm → ポケット 5 mm/);
});
test("central island, excess processing and stock thickness", () => {
  const j = fresh();
  j.ops["A+D+E"] = opFor("pocket", 24, 8);
  assert.equal(assess(j).complete, false);
  assert.equal(assess(j).extra[0].mark, "G");
  delete j.ops["A+D+E"];
  j.t = 23;
  assert.equal(assess(j).complete, false);
});
