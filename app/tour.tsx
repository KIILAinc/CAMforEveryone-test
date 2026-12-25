import React, { useLayoutEffect, useRef } from "react";
import { ArrowRight, ArrowLeft } from "lucide-react";

export const stops = [
  [
    ".two .sheet",
    "CAMとは？",
    "図面から、機械で削る場所と深さを決めます。初めてでも設定できるか試してみましょう。",
  ],
  [
    ".sampleDock",
    "完成見本",
    "この形を目指します。ドラッグで回転、見出しを押すと左に収納できます。",
  ],
  ["[data-tool=cut]", "切り抜き", "穴を開けたい面を選び、板の裏まで切ります。"],
  ["[data-tool=keep]", "切り残し", "残す部材の輪郭を選び、外側を切ります。"],
  ["[data-tool=pocket]", "ポケット", "選んだ面を、底が残る深さまで削ります。"],
  ["[data-tool=trace]", "なぞり彫り", "選んだ線に沿って溝を彫ります。"],
  ["[data-tool=laser]", "レーザー彫刻", "光で表面に模様を刻みます。"],
  [
    ".two .sheet",
    "加工する場所",
    "ツールを選んでから、図面の面や線をクリックします。ピンチで拡大できます。",
  ],
  [
    ".details .stepper",
    "深さの設定",
    "底を残すときは、上面からの深さを入力します。貫通する加工は板厚に自動で合います。",
  ],
  [
    ".finish-edit",
    "加工を確定",
    "1か所ずつ「確定」を押します。加工一覧から後で変更できます。",
  ],
  [
    ".three .stage",
    "仕上がりの確認",
    "ドラッグして角度を変え、完成見本と見比べます。",
  ],
  [
    ".studybar .trouble",
    "困ったとき",
    "迷った点を入力するとヒントが出ます。計測は続きます。",
  ],
  [".studybar .go", "完成", "すべて設定したら、ここから提出します。"],
];
const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(x, hi));
export function Tour({
  index,
  move,
}: {
  index: number;
  move: (next: number) => void;
}) {
  const [selector, title, description] = stops[index],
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
    box
      .querySelector<HTMLButtonElement>(".advance")
      ?.focus({ preventScroll: true });
    const observer = new ResizeObserver(align);
    observer.observe(box);
    observer.observe(el);
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        move(index + (e.key === "ArrowRight" ? 1 : -1));
      }
      if (e.key === "Tab") {
        e.preventDefault();
        box
          .querySelector<HTMLButtonElement>(
            document.activeElement?.classList.contains("advance")
              ? ".back"
              : ".advance",
          )
          ?.focus();
      }
    };
    window.addEventListener("resize", align);
    window.addEventListener("scroll", locate, true);
    window.addEventListener("keydown", key);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", align);
      window.removeEventListener("scroll", locate, true);
      window.removeEventListener("keydown", key);
    };
  }, [index]);
  return (
    <div
      className="tourMask"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tourTitle"
    >
      <div className="spotlight" ref={light} />
      <div ref={card} className="tourCard">
        <ArrowRight className="tourArrow" size={26} strokeWidth={3} />
        <div className="tourHead">
          <h2 id="tourTitle">{title}</h2>
          <small>
            {index + 1} / {stops.length}
          </small>
        </div>
        <p>{description}</p>
        <div className="tourFoot">
          <button className="back" onClick={() => move(index - 1)}>
            <ArrowLeft size={15} />
            戻る
          </button>
          <button className="advance" onClick={() => move(index + 1)}>
            {last ? "計測を開始" : "次へ"}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
