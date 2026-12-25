import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, MousePointer2 } from "lucide-react";
import { types, type Op } from "../lib/cam";

type Kind = Op["type"];
const steps: Record<Kind, [string, string, string]> = {
  cut: ["面を選択", "貫通穴", "深さは板厚に合わせて自動設定されます。"],
  keep: [
    "残す面を選択",
    "部材を切り出す",
    "固定用タブで部材を板につなげます。",
  ],
  pocket: ["面を選択", "底のあるくぼみ", "深さを数値か3Dの矢印で調整します。"],
  trace: ["線を選択", "線に沿った溝", "刃の位置と溝の深さを設定します。"],
  laser: ["面を選択", "表面に彫刻", "紫色の範囲が彫刻されます。"],
};

// Use one contour for the selected area, projected opening and lifted part.
const heart =
  "M0 -10 C-9 -26 -25 -20 -25 -7 C-25 3 -14 11 0 23 C14 11 25 3 25 -7 C25 -20 9 -26 0 -10Z";

function Result({ kind, color: c }: { kind: Kind; color: string }) {
  const clip = useId(),
    grain = useId(),
    wall = useId();
  const keep = kind === "keep",
    trace = kind === "trace";
  const depth = kind === "pocket" ? 6 : 11;
  const plane = (z: number) => `translate(56 ${32 + z}) scale(1.08 .68)`;
  return (
    <svg
      viewBox={keep ? "-4 -28 120 110" : "0 0 112 80"}
      strokeLinejoin="round"
      strokeWidth=".85"
      stroke="#9e744a"
    >
      <defs>
        <clipPath id={clip}>
          <path d={heart} transform={plane(0)} />
        </clipPath>
        <linearGradient id={grain} x2="0.3" y2="1">
          <stop stopColor="#fff0d9" />
          <stop offset="1" stopColor="#edc893" />
        </linearGradient>
        <linearGradient id={wall}>
          <stop stopColor="#94633c" />
          <stop offset=".46" stopColor="#bc8c5a" />
          <stop offset=".55" stopColor="#92603b" />
          <stop offset="1" stopColor="#c69761" />
        </linearGradient>
      </defs>
      <path d="M5 49L56 22L107 49L56 76Z" fill="#20384114" stroke="none" />
      <path d="M5 33L56 60V72L5 45Z" fill="#dab17c" />
      <path d="M107 33L56 60V72L107 45Z" fill="#c3935f" />
      <path d="M5 33L56 6L107 33L56 60Z" fill={`url(#${grain})`} />
      {kind === "laser" ? (
        <g clipPath={`url(#${clip})`} stroke={c}>
          <path d={heart} transform={plane(0)} fill="#bc94cf" />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M27 ${20 + i * 2.5}h58`} />
          ))}
        </g>
      ) : trace ? (
        <g fill="none" strokeWidth="4">
          <path d={heart} transform={plane(0)} stroke="#224e80" />
          <path d={heart} transform={plane(1.3)} stroke={c} strokeWidth="2.7" />
        </g>
      ) : (
        <>
          <g clipPath={`url(#${clip})`} stroke="none">
            <path d={heart} transform={plane(0)} fill={`url(#${wall})`} />
            <path
              d={heart}
              transform={plane(depth)}
              fill={kind === "pocket" ? "#83d6c9" : "#f4f8f9"}
            />
          </g>
          {keep && (
            <g stroke={c}>
              <path d="M29 -2V28M83 -2V28" strokeDasharray="2 2" fill="none" />
              <g fill="#509ac1" stroke="none">
                {Array.from({ length: 12 }, (_, i) => (
                  <path key={i} d={heart} transform={plane(-29 - i)} />
                ))}
              </g>
              <path
                d={heart}
                transform={plane(-40)}
                fill="#bce4f3"
                strokeWidth="1.6"
              />
            </g>
          )}
        </>
      )}
      {!trace && (
        <path
          d={heart}
          transform={plane(0)}
          fill="none"
          stroke={c}
          strokeWidth="1.4"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}
function Diagram({ kind, color: c }: { kind: Kind; color: string }) {
  const trace = kind === "trace";
  return (
    <div className="guide-figures" aria-hidden="true">
      <svg viewBox="0 0 112 80" fill="none" strokeLinejoin="round">
        <rect
          x="21"
          y="5"
          width="70"
          height="70"
          rx="4"
          stroke="#bdcdd1"
          fill="#fff"
        />
        <path
          d={heart}
          transform="translate(56 39)"
          stroke={c}
          strokeWidth={trace ? 3 : 2}
          fill={trace ? "none" : c}
          fillOpacity=".18"
        />
        <MousePointer2
          x={trace ? 67 : 53}
          y={trace ? 43 : 37}
          width="24"
          height="24"
          fill="#213c46"
          stroke="white"
          strokeWidth={1.5}
        />
      </svg>
      <ArrowRight size={18} color="#84979f" />
      <Result kind={kind} color={c} />
    </div>
  );
}

export function MachiningTool({
  kind,
  color,
  active,
  choose,
  children,
}: {
  kind: Kind;
  color: string;
  active: boolean;
  choose: () => void;
  children: React.ReactNode;
}) {
  const id = useId(),
    timer = useRef<number | undefined>(undefined);
  const [pos, set] = useState<React.CSSProperties | null>(null);
  function hide() {
    window.clearTimeout(timer.current);
    set(null);
  }
  function show(el: HTMLButtonElement, delay = 240) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const r = el.getBoundingClientRect(),
        w = Math.min(292, innerWidth - 20);
      const beside = r.left > w + 18 || innerWidth - r.right > w + 18;
      const left = beside
        ? r.left > w + 18
          ? r.left - w - 10
          : r.right + 10
        : Math.max(
            10,
            Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2),
          );
      const y = beside
        ? Math.max(10, Math.min(innerHeight - 225, r.top - 75))
        : r.top > innerHeight / 2
          ? null
          : r.bottom + 8;
      set({
        width: w,
        left,
        ...(y === null ? { bottom: innerHeight - r.top + 8 } : { top: y }),
      });
    }, delay);
  }
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && pos) {
        e.stopPropagation();
        hide();
      }
    };
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("keydown", escape, true);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("keydown", escape, true);
    };
  }, [pos]);
  const [target, result, hint] = steps[kind];
  return (
    <>
      <button
        aria-pressed={active}
        aria-describedby={pos ? id : undefined}
        data-tool={kind}
        className={"tool " + (active ? "chosen" : "")}
        onPointerEnter={(e) => {
          if (e.pointerType !== "touch") show(e.currentTarget);
        }}
        onPointerLeave={hide}
        onPointerDown={hide}
        onBlur={hide}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible"))
            show(e.currentTarget, 0);
        }}
        onClick={() => {
          hide();
          choose();
        }}
      >
        {children}
      </button>
      {pos &&
        createPortal(
          <div className="tool-guide" role="tooltip" id={id} style={pos}>
            <strong>
              <i style={{ background: color }} />
              {types[kind]}
            </strong>
            <Diagram kind={kind} color={color} />
            <div className="guide-labels">
              <span>{target}</span>
              <span>{result}</span>
            </div>
            <p>{hint}</p>
          </div>,
          document.body,
        )}
    </>
  );
}

type Side = NonNullable<Op["side"]>;

export function BitPosition({
  value,
  onChange,
  openPath = false,
}: {
  value: Side;
  onChange: (side: Side) => void;
  openPath?: boolean;
}) {
  return (
    <div role="group" aria-label="刃の位置">
      {(["inside", "center", "outside"] as const).map((side, i) => {
        // Viewed from above, the right of a downward path is screen left.
        const radius = 4;
        const x = (openPath ? 26 : 34) + (i - 1) * radius;
        const hint = openPath
          ? ["進行方向の右側", "線の真上", "進行方向の左側"]
          : ["輪郭の内側", "輪郭線の真上", "輪郭の外側"];
        return (
          <button
            key={side}
            type="button"
            aria-pressed={value === side}
            title={`刃の中心が${hint[i]}を通ります`}
            onClick={() => onChange(side)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 48 32"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {openPath ? (
                <path
                  d="M26 2V30m-4-4 4 4 4-4"
                  stroke="#435c66"
                  strokeWidth="1.7"
                />
              ) : (
                <path
                  d="M34 16 C34 18.833 33 21.667 31.167 24.167 C29.333 26.667 26.667 28.833 24 28.75 C21.333 28.667 18.667 26.333 15.5 25 C12.333 23.667 8.667 23.333 6.833 21.5 C5 19.667 5 16.333 6.167 13.583 C7.333 10.833 9.667 8.667 12 6.767 C14.333 4.867 16.667 3.233 19.167 2.65 C21.667 2.067 24.333 2.533 26.5 3.517 C28.667 4.5 30.333 6 31.667 8.167 C33 10.333 34 13.167 34 16Z"
                  fill="#eed3aa"
                  fillOpacity=".55"
                  stroke="#52666d"
                  strokeWidth="1.6"
                />
              )}
              <circle
                cx={x}
                cy="16"
                r={radius}
                fill="#16b3a6"
                fillOpacity=".28"
                stroke="#007d75"
                strokeWidth=".9"
              />
              <circle
                cx={x}
                cy="16"
                r="1.3"
                fill="#007d75"
                stroke="white"
                strokeWidth=".5"
              />
            </svg>
            {["内側", "中心", "外側"][i]}
          </button>
        );
      })}
    </div>
  );
}
