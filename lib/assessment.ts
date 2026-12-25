import target from "../target.json";
import { ring, types, type Job, type Op, type Shape } from "./cam";

const reference = target as Job;
const tasks = [
  { id: "A+B", label: "底のある穴", shape: [1], mark: "A" },
  { id: "A+C", label: "貫通穴", shape: [2], mark: "B" },
  { id: "A+D", label: "環状溝", shape: [3, 4], mark: "C" },
  { id: "A+F", label: "左の段差", shape: [5], mark: "D" },
  { id: "P1", label: "外形", shape: [0], mark: "E" },
];

function describe(op?: Op) {
  return op
    ? types[op.type] +
        (op.depth ? " " + op.depth + " mm" : "") +
        (op.tabs ? "（タブあり）" : "")
    : "未設定";
}

// Compare contours relative to the outer profile. Moving the entire part
// on the stock or reordering object keys must not change the grade.
function sameContour(shape: Shape, expected: Shape, dx: number, dy: number) {
  if (!shape || (shape.kind === "path" && !shape.closed)) return false;
  const a = ring(shape),
    b = ring(expected);
  return (
    a.length === b.length &&
    a.every(
      ([x, y], i) =>
        Math.abs(x - b[i][0] - dx) < 1e-5 && Math.abs(y - b[i][1] - dy) < 1e-5,
    )
  );
}

export function assess(job: Job) {
  const dx = (job.shapes[0]?.x ?? 0) - reference.shapes[0].x;
  const dy = (job.shapes[0]?.y ?? 0) - reference.shapes[0].y;
  const changed = reference.shapes.map(
    (s, i) => !sameContour(job.shapes[i], s, dx, dy),
  );
  const unused = Object.keys(job.ops).filter(
    (id) => !tasks.some((t) => t.id === id),
  );
  const extra: { id: string; label: string; mark: string }[] = [];
  const note = (id: string, label: string, mark = "") =>
    extra.push({ id, label, mark });
  if (job.t !== reference.t) note("stock", "板厚 " + job.t + " mm → 24 mm");
  if (job.shapes.length > reference.shapes.length)
    note("shapes", "図面に余分な輪郭があります");
  for (const id of unused) {
    const [area, mark] = (
      {
        A: ["板の中央面", "F"],
        "A+D+E": ["環状溝の中央", "G"],
        P2: ["穴の輪郭", "A"],
        P3: ["貫通穴の輪郭", "B"],
        P4: ["溝の外周", "C"],
        P5: ["溝の内周", "G"],
        P6: ["段差の輪郭", "D"],
      } as Record<string, string[]>
    )[id] ?? ["領域 " + id, ""];
    note(
      id,
      area +
        "の" +
        describe(job.ops[id]) +
        "を削除" +
        (mark === "G" ? "（中央は残す）" : ""),
      mark,
    );
  }
  const checks = tasks.map(({ id, label, shape, mark }) => {
    const op = job.ops[id],
      goal = reference.ops[id];
    const problems: string[] = [];
    if (shape.some((i) => changed[i]))
      problems.push("輪郭の形・位置を図面に戻す");
    if (!op || op.type !== goal.type || op.depth !== goal.depth || op.tabs)
      problems.push(describe(op) + " → " + describe(goal));
    if (id === "P1" && !op) problems.push("右端の輪郭線を選択");
    if (id === "A+D" && !op) problems.push("二重円の間だけを選択");
    return {
      id,
      mark,
      label,
      correct: problems.length === 0,
      problems,
      expected: goal,
      actual: op ?? null,
    };
  });
  const score = checks.filter((c) => c.correct).length;
  return {
    checks,
    score,
    extra,
    complete: score === checks.length && !extra.length,
    drawingUnchanged:
      job.t === reference.t &&
      job.shapes.length === reference.shapes.length &&
      !changed.some(Boolean) &&
      Math.abs(dx) < 1e-5 &&
      Math.abs(dy) < 1e-5,
  };
}
