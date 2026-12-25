import {
  type Job,
  type Face,
  type Point,
  ring,
  inside,
  defaultBit,
  regions,
} from "./cam";
import { parallel, shape } from "./cad";
import { preview } from "./keep";

// Plan-view tool centres only. No plunges, feeds or machine commands.
export function centers(j: Job, f: Face): Point[][] {
  const o = j.ops[f.id],
    d = (j.bit || defaultBit).diameter,
    r = d / 2;
  if (!o || (o.type !== "cut" && o.type !== "pocket")) return [];
  const [p, inner] = f.poly,
    s = shape(p, true);
  const cx = s.x + s.w / 2,
    cy = s.y + s.h / 2;
  if (
    f.poly.length === 1 &&
    p.length > 32 &&
    p.every(
      ([x, y]) => Math.abs(Math.hypot(x - cx, y - cy) - s.w / 2) < 0.002,
    ) &&
    s.w > d
  ) {
    const outer = s.w / 2 - r,
      n = o.type === "cut" ? 1 : Math.max(1, Math.ceil(outer / (d * 0.45)));
    if (n > 512) return [];
    return Array.from({ length: n }, (_, i) => {
      const rad = (outer * (i + 1)) / n;
      return Array.from({ length: 161 }, (_, k): Point => [
        cx + rad * Math.cos((k * Math.PI) / 80),
        cy + rad * Math.sin((k * Math.PI) / 80),
      ]);
    });
  }
  if (f.poly.length === 2 && inner.length === p.length && p.length <= 2048) {
    try {
      const island = shape(inner, true),
        expanded = ring(parallel(island, d));
      if (
        expanded.every(([x, y]) =>
          p.some(([u, v]) => Math.hypot(u - x, v - y) < 0.001),
        )
      )
        return [ring(parallel(island, r))];
    } catch {
      return [];
    }
  }
  // Open ended rectangular rebates adjoining an external profile.
  if (
    f.poly.length === 1 &&
    p.length === 5 &&
    s.w >= d &&
    s.h >= d &&
    p.every(
      ([x, y]) =>
        Math.abs(Math.abs(x - cx) - s.w / 2) < 1e-6 &&
        Math.abs(Math.abs(y - cy) - s.h / 2) < 1e-6,
    )
  ) {
    const { footprint } = preview(j);
    if (!footprint.length) return [];
    const open = (x: number, y: number) =>
      !footprint.some((b) => inside([x, y], b));
    const left = open(s.x - 0.01, cy),
      right = open(s.x + s.w + 0.01, cy);
    if (left === right || !open(cx, s.y - 0.01) || !open(cx, s.y + s.h + 0.01))
      return [];
    const x0 = s.x + (left ? 0 : r),
      x1 = s.x + s.w - (right ? 0 : r),
      n = Math.ceil((x1 - x0) / (0.45 * d));
    const pts: Point[] = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + (i * (x1 - x0)) / n,
        a = s.y - r,
        b = s.y + s.h + r;
      pts.push([x, i % 2 ? b : a], [x, i % 2 ? a : b]);
    }
    return [pts];
  }
  return [];
}
export function routeSummary(j: Job) {
  const p = preview(j),
    faces = regions(j.shapes);
  return Object.entries(j.ops).map(([id, op]) => {
    const face = faces.find((f) => f.id === id);
    const lines =
      op.type === "keep"
        ? p.routes.find((a) => a.id === id)?.center.flat()
        : face
          ? centers(j, face)
          : undefined;
    return {
      id,
      depth: op.depth,
      passes: lines?.length ?? 0,
      points: lines?.reduce((n, line) => n + line.length, 0) ?? 0,
    };
  });
}
