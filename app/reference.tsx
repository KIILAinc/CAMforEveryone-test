import React, { useEffect, useRef, useState } from "react";
import {
  Minus,
  Plus,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { vertices, triangles } from "../part.json";

// Orthographic rendering of the supplied STEP mesh. No CAM operations or tool colours.
export function renderPart(
  w: number,
  h: number,
  angle: number,
  tilt: number,
  zoom: number,
  measure?: (project: (x: number, y: number, z: number) => number[]) => void,
) {
  const c = Math.cos(angle),
    s = Math.sin(angle),
    k = Math.sin(tilt),
    t = Math.cos(tilt);
  const pts = vertices.map(([x, y, z]) => [
    c * x - s * y,
    -k * (s * x + c * y) - t * z,
    k * z - t * (s * x + c * y),
  ]);
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const l = Math.min(...xs),
    r = Math.max(...xs),
    u = Math.min(...ys),
    b = Math.max(...ys);
  const scale =
    zoom *
    Math.min((w - Math.min(280, w * 0.46)) / (r - l), (h - 26) / (b - u));
  measure?.((x, y, z) => [
    (w / 2 + scale * (c * x - s * y - (r + l) / 2)) / 2,
    (h / 2 + scale * (-k * (s * x + c * y) - t * z - (u + b) / 2)) / 2,
  ]);

  for (const p of pts) {
    p[0] = w / 2 + scale * (p[0] - (r + l) / 2);
    p[1] = h / 2 + scale * (p[1] - (u + b) / 2);
    p[2] *= scale;
  }
  const depth = new Float32Array(w * h).fill(-Infinity),
    pixels = new Uint8ClampedArray(w * h * 4);
  for (const [i, j, m] of triangles) {
    const [x, y, z] = pts[i],
      a = pts[j],
      d = pts[m];
    const ax = a[0] - x,
      ay = a[1] - y,
      az = a[2] - z,
      bx = d[0] - x,
      by = d[1] - y,
      bz = d[2] - z;
    const det = ax * by - ay * bx;
    if (det >= -1e-7) continue;
    const nx = ay * bz - az * by,
      ny = az * bx - ax * bz;
    const light = (0.32 * nx + 0.42 * ny - 0.8 * det) / Math.hypot(nx, ny, det);
    const shade = 144 + 82 * light;
    const left = Math.max(0, Math.ceil(Math.min(x, a[0], d[0]))),
      right = Math.min(w - 1, Math.floor(Math.max(x, a[0], d[0])));
    const top = Math.max(0, Math.ceil(Math.min(y, a[1], d[1]))),
      bottom = Math.min(h - 1, Math.floor(Math.max(y, a[1], d[1])));
    for (let v = top; v <= bottom; v++)
      for (let u = left; u <= right; u++) {
        const A = ((u - x) * by - (v - y) * bx) / det,
          B = ((v - y) * ax - (u - x) * ay) / det;
        if (A < -1e-8 || B < -1e-8 || A + B > 1.00000001) continue;
        const q = w * v + u,
          hz = z + A * az + B * bz;
        if (depth[q] >= hz) continue;
        depth[q] = hz;
        pixels[q * 4] = pixels[q * 4 + 1] = pixels[q * 4 + 2] = shade;
        pixels[q * 4 + 3] = 255;
      }
  }
  // Delineate only visible silhouette, steps and creases.
  for (let q = w + 1; q < depth.length - w - 1; q++) {
    if (!pixels[4 * q + 3]) continue;
    if (
      Math.abs(depth[q - 1] + depth[q + 1] - 2 * depth[q]) > 0.85 ||
      Math.abs(depth[q - w] + depth[q + w] - 2 * depth[q]) > 0.85
    )
      pixels[q * 4] = pixels[q * 4 + 1] = pixels[q * 4 + 2] = 67;
  }
  return pixels;
}

const home = [0.64, 1, 1];
const dimensions = [
  { point: [7, 30, 7], title: "φ38.5", value: "深さ 5" },
  { point: [7.6, -24.7, 12], title: "φ18.5", value: "貫通 24" },
  { point: [8.45, -62.38, 4], radius: 19, title: "幅 6", value: "深さ 8" },
  { point: [-41, 22, 2], title: "幅 18.4", value: "深さ 10" },
  { point: [-50, -61, -5], title: "外形", value: "貫通 24" },
] as const;

// Draw using the mesh projection, in CSS pixels. Keep labels in the margins.
export function annotate(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: (x: number, y: number, z: number) => number[],
  angle: number,
) {
  // Anchor the groove on its screen-side flank so the central island cannot hide the dot.
  const tags = dimensions.map((dim, i) => {
    const { point, title, value } = dim;
    const left = (i >= 3) === (Math.cos(angle) > 0);
    const offset = "radius" in dim ? (left ? -dim.radius : dim.radius) : 0;
    const [x, y] = project(
      point[0] + offset * Math.cos(angle),
      point[1] - offset * Math.sin(angle),
      point[2],
    );
    return { x, y, title, value, left };
  });
  ctx.save();
  ctx.scale(2, 2);
  for (const left of [true, false]) {
    const group = tags
      .filter(
        (p) => p.left === left && p.x >= 0 && p.y >= 0 && p.x <= w && p.y <= h,
      )
      .sort((a, b) => a.y - b.y);
    const bw = w < 360 ? 59 : 68;
    group.forEach(({ x, y, title, value }, i) => {
      const cy = ((i + 0.5) * h) / group.length;
      const edge = left ? bw + 5 : w - bw - 5;
      ctx.beginPath();
      ctx.moveTo(edge, cy);
      ctx.lineTo(edge + (left ? 6 : -6), cy);
      ctx.lineTo(x, y);
      ctx.strokeStyle = "#ffffffda";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "#384950";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fillStyle = "#20353c";
      ctx.fill();
      ctx.strokeStyle = "white";
      ctx.stroke();
    });
    group.forEach(({ title, value }, i) => {
      const cy = ((i + 0.5) * h) / group.length;
      const x = left ? 5 : w - bw - 5;
      ctx.beginPath();
      ctx.roundRect(x, cy - 17, bw, 34, 6);
      ctx.fillStyle = "#ffffffef";
      ctx.fill();
      ctx.strokeStyle = "#cfdadd";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "500 11px sans-serif";
      ctx.fillStyle = "#40565f";
      ctx.fillText(title, x + bw / 2, cy - 7);
      ctx.font = "bold 12px sans-serif";
      ctx.fillStyle = "#182e35";
      ctx.fillText(value, x + bw / 2, cy + 7);
    });
  }
  ctx.restore();
}

export function Model({ open, toggle }: { open: boolean; toggle: () => void }) {
  const [large, enlarge] = useState(false);
  useEffect(() => {
    if (!large) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") enlarge(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [large]);

  const canvas = useRef<HTMLCanvasElement>(null),
    points = useRef(new Map<number, number[]>());
  const [pose, set] = useState(home);
  const zoom = (factor: number) =>
    set(([a, t, z]) => [a, t, Math.min(3, Math.max(0.55, z * factor))]);
  useEffect(() => {
    const el = canvas.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoom(Math.exp(-0.002 * e.deltaY));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  useEffect(() => {
    const el = canvas.current!;
    let frame = 0;
    function paint() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const w = (el.width = el.clientWidth * 2),
          h = (el.height = el.clientHeight * 2);
        if (!w || !h) return;
        const ctx = el.getContext("2d")!;
        let projection: (x: number, y: number, z: number) => number[];
        const pixels = renderPart(
          w,
          h,
          pose[0],
          pose[1],
          pose[2],
          (project) => {
            projection = project;
          },
        );
        ctx.putImageData(new ImageData(pixels, w, h), 0, 0);
        if (pose[1] > 0) annotate(ctx, w / 2, h / 2, projection!, pose[0]);
      });
    }
    const observer = new ResizeObserver(paint);
    observer.observe(el);
    paint();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [pose]);
  return (
    <div className="refSlot">
      {large && <div className="refCurtain" onClick={() => enlarge(false)} />}
      <div
        className={"sampleDock" + (large ? " fullRef" : "")}
        inert={!open}
        aria-hidden={!open}
      >
        <div className="dockHeader">
          <button
            className="dockTitle"
            aria-expanded={open}
            title="左に収納"
            onClick={() => {
              enlarge(false);
              toggle();
            }}
          >
            <ChevronLeft size={17} />
            完成見本
          </button>
          <small>上面・板厚24 mm</small>
          <div className="modelKeys">
            <button aria-label="見本を縮小" onClick={() => zoom(0.8)}>
              <Minus size={16} />
            </button>
            <button aria-label="見本の視点を戻す" onClick={() => set(home)}>
              <RotateCcw size={15} />
            </button>
            <button aria-label="見本を拡大" onClick={() => zoom(1.25)}>
              <Plus size={16} />
            </button>
            <button
              aria-label={large ? "元のサイズ" : "見本を大きく表示"}
              onClick={() => enlarge(!large)}
            >
              {large ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
        <canvas
          ref={canvas}
          aria-label="完成見本の3Dモデル"
          title="ドラッグで回転、ピンチで拡大・縮小"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            points.current.set(e.pointerId, [e.clientX, e.clientY]);
          }}
          onLostPointerCapture={(e) => points.current.delete(e.pointerId)}
          onPointerMove={(e) => {
            const p = points.current,
              old = p.get(e.pointerId);
            if (!old) return;
            const x = e.clientX,
              y = e.clientY,
              dx = x - old[0],
              dy = y - old[1];
            p.set(e.pointerId, [x, y]);
            if (p.size === 1)
              set(([a, t, z]) => [
                a + dx * 0.012,
                Math.max(-1.57, Math.min(1.57, t + dy * 0.012)),
                z,
              ]);
            else if (p.size === 2) {
              const [u, v] = Array.from(p.entries()).find(
                ([id]) => id !== e.pointerId,
              )![1];
              zoom(
                Math.hypot(u - x, v - y) /
                  Math.max(1, Math.hypot(u - old[0], v - old[1])),
              );
            }
          }}
        />
      </div>
      {!open && (
        <button className="refReopen" aria-expanded={false} onClick={toggle}>
          完成見本 <ChevronRight size={16} />
        </button>
      )}
    </div>
  );
}
