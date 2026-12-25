import React, { useEffect, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { vertices, triangles } from "../part.json";

// Orthographic rendering of the supplied STEP mesh. No CAM operations or tool colours.
export function renderPart(
  w: number,
  h: number,
  angle: number,
  tilt: number,
  zoom: number,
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
  const scale = 0.9 * zoom * Math.min(w / (r - l), h / (b - u));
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

const home = [0.77, 0.83, 1];
export function Model() {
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
        if (w && h)
          el.getContext("2d")!.putImageData(
            new ImageData(renderPart(w, h, pose[0], pose[1], pose[2]), w, h),
            0,
            0,
          );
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
    <div className="referencePart">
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
      <div className="modelKeys">
        <button aria-label="縮小" onClick={() => zoom(0.8)}>
          <Minus size={17} />
        </button>
        <button aria-label="視点を戻す" onClick={() => set(home)}>
          <RotateCcw size={16} />
        </button>
        <button aria-label="拡大" onClick={() => zoom(1.25)}>
          <Plus size={17} />
        </button>
      </div>
    </div>
  );
}
