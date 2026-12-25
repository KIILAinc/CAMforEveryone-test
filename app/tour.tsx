import React, { useLayoutEffect, useRef } from "react";
import { ArrowRight, ArrowLeft } from "lucide-react";

export const practice = {
  name: "丸の練習",
  w: 84,
  h: 210,
  t: 24,
  shapes: [14, 80, 146].map((y) => ({
    kind: "ellipse",
    x: 17,
    y,
    w: 50,
    h: 50,
  })),
  ops: {},
};
type Stop = {
  selector: string;
  title: string;
  description: string;
  action?: string;
  value?: string;
  lesson: number;
  reset: number;
};
export const stops: Stop[] = [
  {
    selector: ".two .sheet",
    title: "3つの丸で練習",
    description:
      "CAMでは、機械で削る場所と深さを決めます。まずは3種類の加工を試しましょう。練習時間は計測しません。",
    lesson: 0,
    reset: 0,
  },
];
[
  [
    "cut",
    "切り抜き",
    "上",
    "A",
    "円の内側をくり抜き、穴を開けます。",
    "板を貫く穴ができました。",
  ],
  [
    "keep",
    "切り残し",
    "真ん中",
    "B",
    "円の外側を切り、丸い部品を残します。",
    "円の外側が切れ、中央に丸い部品が残りました。",
  ],
  [
    "pocket",
    "ポケット",
    "下",
    "C",
    "底を残して削ります。",
    "底のあるくぼみができました。",
  ],
].forEach(([tool, name, where, id, how, done], i) => {
  const info = { lesson: i + 1, reset: stops.length };
  stops.push(
    {
      ...info,
      selector: "[data-tool=" + tool + "]",
      title: name,
      description: how + "「" + name + "」を押してください。",
      action: "tool",
      value: tool,
    },
    {
      ...info,
      selector: '[data-region="' + id + '"]',
      title: "削る場所",
      description: where + "の丸の内側をクリックしてください。",
      action: "select",
      value: id,
    },
  );
  if (i === 2)
    stops.push({
      ...info,
      selector: ".details .stepper",
      title: "深さを4 mmに",
      description: "− を2回押すか、4を入力してEnterを押してください。",
      action: "depth",
    });
  stops.push(
    {
      ...info,
      selector: ".finish-edit",
      title: "加工を確定",
      description: "「確定」を押して仕上がりを見てみましょう。",
      action: "confirm",
      value: id,
    },
    {
      ...info,
      selector: ".three .stage",
      title: i === 2 ? "練習完了" : "仕上がり",
      description:
        done +
        (i === 2
          ? " 本番は左下の完成見本に合わせます。全問正解で自動終了し、途中でも「提出」できます。"
          : ""),
    },
  );
});
const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(x, hi));
export function Tour({
  index,
  move,
}: {
  index: number;
  move: (next: number) => void;
}) {
  const { selector, title, description, action, lesson, reset } = stops[index],
    last = index === stops.length - 1;
  const card = useRef<HTMLDivElement>(null),
    light = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>(selector)!,
      box = card.current!,
      frame = light.current!;
    if (!el) return;
    const sidebar = document.querySelector<HTMLElement>("aside .scroll")!;
    if (!sidebar.contains(el)) sidebar.scrollTop = 0;
    function locate() {
      const { innerWidth: w, innerHeight: h } = window;
      const r = el.getBoundingClientRect();
      const l = Math.max(4, r.left - 5),
        t = Math.max(4, r.top - 5),
        right = Math.min(w - 4, r.right + 5),
        bottom = Math.min(h - 4, r.bottom + 5);
      const cw = box.offsetWidth,
        ch = box.offsetHeight;
      let side =
        right + cw + 42 <= w
          ? "right"
          : l >= cw + 42
            ? "left"
            : t > h - bottom
              ? "top"
              : "bottom";
      const horiz = side === "left" || side === "right";
      const cx = (l + right) / 2,
        cy = (t + bottom) / 2;
      const x = clamp(
        horiz ? (side === "left" ? l - cw - 30 : right + 30) : cx - cw / 2,
        10,
        w - cw - 10,
      );
      const y = clamp(
        horiz ? cy - ch / 2 : side === "top" ? t - ch - 30 : bottom + 30,
        10,
        h - ch - 10,
      );
      Object.assign(frame.style, {
        left: l + "px",
        top: t + "px",
        width: right - l + "px",
        height: bottom - t + "px",
      });
      Object.assign(box.style, { left: x + "px", top: y + "px" });
      box.dataset.side = side;
      box.style.setProperty(
        "--aim",
        clamp(horiz ? cy - y : cx - x, 22, (horiz ? ch : cw) - 22) + "px",
      );
    }
    function align() {
      el.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: "instant",
      });
      if (innerWidth <= 820 && !el.closest("header")) {
        const r = el.getBoundingClientRect();
        if (r.top < 75 || r.bottom > innerHeight - 24)
          el.scrollIntoView({ block: "center", behavior: "instant" });
      }
      locate();
    }
    align();
    if (action) {
      el.setAttribute("data-practice", "active");
      if (action !== "depth") el.focus({ preventScroll: true });
    }
    if (!action)
      box
        .querySelector<HTMLButtonElement>(".advance")
        ?.focus({ preventScroll: true });
    const observer = new ResizeObserver(align);
    observer.observe(box);
    observer.observe(el);
    const key = (e: KeyboardEvent) => {
      if (!action && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        move(e.key === "ArrowRight" ? index + 1 : index === 0 ? -1 : reset);
      }
      if (e.key === "Tab") {
        const options = [
          ...(action
            ? [el, ...el.querySelectorAll<HTMLElement>("button:enabled,input")]
            : []),
          ...box.querySelectorAll<HTMLElement>("button"),
        ].filter((n) => n.tabIndex >= 0);
        e.preventDefault();
        const from = options.indexOf(document.activeElement as HTMLElement);
        options[
          (from + (e.shiftKey ? -1 : 1) + options.length) % options.length
        ]?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("resize", align);
    window.addEventListener("scroll", locate, true);
    window.addEventListener("keydown", key);
    return () => {
      el.removeAttribute("data-practice");
      observer.disconnect();
      window.removeEventListener("resize", align);
      window.removeEventListener("scroll", locate, true);
      window.removeEventListener("keydown", key);
    };
  }, [index]);
  return (
    <div
      className={"tourMask" + (action ? " interactive" : "")}
      role="dialog"
      aria-modal={!action}
      aria-labelledby="tourTitle"
    >
      <div className="spotlight" ref={light} />
      <div ref={card} className="tourCard">
        <ArrowRight className="tourArrow" size={26} strokeWidth={3} />
        <div className="tourHead">
          <h2 id="tourTitle">{title}</h2>
          <small>{lesson ? "練習 " + lesson + " / 3" : ""}</small>
        </div>
        <p>{description}</p>
        <div className="tourFoot">
          <button className="back" onClick={() => move(index ? reset : -1)}>
            <ArrowLeft size={15} />
            {index ? "やり直す" : "戻る"}
          </button>
          {!action && (
            <button className="advance" onClick={() => move(index + 1)}>
              {last ? "本番を開始" : index ? "次へ" : "練習を開始"}
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
