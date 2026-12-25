import React from "react";
import { CheckCircle2 } from "lucide-react";
import target from "../target.json";
import { regions, path, ring, type Job } from "../lib/cam";
import type { assess } from "../lib/assessment";

const shapes = (target as Job).shapes;
const marks: Record<string, [string, number, number, number, number]> = {
  A: ["A+B", 69, 82, 133, 82],
  B: ["A+C", 69.5, 136.7, 133, 132],
  C: ["A+D", 89.5, 174, 133, 170],
  D: ["A+F", 21, 86, -9, 86],
  E: ["P1", 112, 202, 133, 208],
  F: ["A", 48, 44, -9, 44],
  G: ["A+D+E", 70, 174, -9, 174],
};
export function Results({ result }: { result: ReturnType<typeof assess> }) {
  const errors = result.checks
    .filter((c) => !c.correct)
    .map((c) => ({ mark: c.mark, label: c.label, lines: c.problems }))
    .concat(
      result.extra.map((e) => ({ mark: e.mark, label: e.label, lines: [] })),
    );
  if (result.complete)
    return (
      <div className="pass">
        <CheckCircle2 size={22} />
        全5か所が正解です
      </div>
    );
  const bad = [...new Set(errors.map((e) => e.mark).filter(Boolean))];
  const faces = regions(shapes);
  return (
    <section className="results">
      <h2>見本との違い</h2>
      <div className="comparison">
        <svg viewBox="-20 0 166 224" aria-label="修正箇所を示す図面" role="img">
          {shapes.map((s, i) => (
            <path
              key={i}
              d={path([ring(s)])}
              stroke="#455c63"
              strokeWidth="1"
              fill="none"
            />
          ))}
          {bad.map((key) => {
            const [id, x, y, mx, my] = marks[key];
            return (
              <g key={key}>
                <path
                  d={path(
                    faces.find((f) => f.id === id)?.poly ?? [ring(shapes[0])],
                  )}
                  fill={id === "P1" ? "none" : "#e56e452b"}
                  stroke="#c24924"
                  strokeWidth={id === "P1" ? 2 : 1}
                />
                <path
                  d={`M${x},${y}L${mx},${my}`}
                  stroke="#ae401f"
                  strokeWidth="1"
                />
                <circle cx={x} cy={y} r="1.8" fill="#ad3819" />
                <circle cx={mx} cy={my} r="8.3" fill="#b44120" />
                <text
                  x={mx}
                  y={my + 0.5}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="white"
                >
                  {key}
                </text>
              </g>
            );
          })}
        </svg>
        <div>
          {errors.map(({ mark, label, lines }, i) => (
            <div className="difference" key={i}>
              <b>{mark || "!"}</b>
              <div>
                {label}
                {lines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
