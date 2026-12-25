import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import Editor from "./app/page";
import { Tour, stops } from "./app/tour";

import target from "./target.json";
import "./app/globals.css";
import "./style.css";
const labels = [
  "A　底のある穴　φ38.5 × 深さ5",
  "B　貫通穴　φ18.5 × 深さ24",
  "C　環状溝　幅6 × 深さ8・中央を残す",
  "D　左の段差　幅18.4 × 深さ10",
  "外形　右上の曲線を含めて切り出す",
];
let start = 0,
  events = [],
  issues = [],
  spent = {},
  focus = "",
  since = 0;
const ms = () => Date.now() - start;
function log(action, data = null) {
  const t = ms();
  events.push({ ms: t, action, data });
  if (
    ["tool", "select", "confirm", "finish", "undo", "redo"].includes(action)
  ) {
    if (focus) spent[focus] = (spent[focus] || 0) + t - since;
    focus = action === "select" ? data : "";
    since = t;
  }
}
function Timer() {
  let [t, tick] = state(0);
  useEffect(() => {
    let i = setInterval(() => tick(Math.floor(ms() / 1000)), 200);
    return () => clearInterval(i);
  }, []);
  return (
    <strong className="clock">
      ◷ {String(Math.floor(t / 60)).padStart(2, "0")}:
      {String(t % 60).padStart(2, "0")}
    </strong>
  );
}
const hints = {
  操作方法:
    "加工ツールを選び、図面の面か線を指定します。深さを入力し「確定」を押します。",
  用語: "φは直径です。貫通は裏まで穴を開け、ポケットは底を残します。",
  "穴・溝": "二重円の中央を残すには、図面を拡大して2本の円の間だけを選びます。",
  "外形・段差":
    "段差と外形は別々に設定できます。部材を残すときは「切り残し」で右端の輪郭線を選びます。",
  その他:
    "加工一覧から経路を選ぶと設定を変更できます。意図しない変更は上部の戻る矢印で取り消せます。",
};
function download(r) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(r)], { type: "application/json" }),
  );
  a.download = "CAM-" + r.id + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Study() {
  const [step, S] = state(0),
    [who, W] = state({}),
    [j, J] = state({ ...target, ops: {} }),
    [modal, M] = state(""),
    [hint, H] = state(""),
    [report, R] = state(null),
    [status, T] = state("");
  const endpoint = window.sheetURL;
  async function send(r) {
    if (!endpoint) return T("シート未接続です。JSONを担当者に渡してください。");
    T("送信中…");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        body: JSON.stringify(r),
        signal: AbortSignal.timeout(30000),
      });
      if ((await res.text()) !== r.id) throw Error();
      T("送信済み");
    } catch {
      T("未送信です。再送するかJSONを担当者に渡してください。");
    }
  }
  function edit(n) {
    for (let id of new Set([...Object.keys(j.ops), ...Object.keys(n.ops)])) {
      let o = n.ops[id];
      if (JSON.stringify(o) !== JSON.stringify(j.ops[id]))
        log(!o ? "delete" : j.ops[id] ? "change" : "add", { id, op: o });
    }
    if (n.shapes !== j.shapes) log("drawing");
    if (n.bit !== j.bit) log("bit", n.bit);
    J(n);
  }
  function finish() {
    log("finish");
    const same =
      JSON.stringify(j.shapes) === JSON.stringify(target.shapes) && j.t === 24;
    const checks = Object.entries(target.ops).map(([id, o], i) => {
      let x = j.ops[id];
      return {
        id,
        label: labels[i],
        correct:
          j.t === 24 &&
          [[1], [2], [3, 4], [5], [0]][i].every(
            (k) =>
              JSON.stringify(j.shapes[k]) === JSON.stringify(target.shapes[k]),
          ) &&
          x?.type === o.type &&
          x.depth === o.depth &&
          !x.tabs,
      };
    });
    const score = checks.filter((c) => c.correct).length;
    R({
      ...who,
      id: crypto.randomUUID(),
      startedAt: new Date(start).toISOString(),
      seconds: events.at(-1).ms / 1000,
      checks,
      score,
      drawingUnchanged: same,
      complete: same && score === 5 && Object.keys(j.ops).length === 5,
      events,
      issues,
      operationMs: spent,
      job: j,
      counts: Object.fromEntries(
        ["undo", "redo", "delete", "change"].map((k) => [
          k,
          events.filter((e) => e.action === k).length,
        ]),
      ),
    });
    S(5);
  }
  const [tourIndex, showStop] = state(0);
  const guiding = step === 1;
  function move(i: number) {
    if (i < 0) {
      S(0);
      return;
    }
    if (i === stops.length) {
      window.scrollTo(0, 0);
      start = Date.now();
      log("start");
      S(4);
      return;
    }
    showStop(i);
  }
  if (guiding || step === 4)
    return (
      <>
        <Editor
          guiding={guiding}
          example={
            guiding &&
            [".details .stepper", ".finish-edit"].includes(stops[tourIndex][0])
          }
          job={j}
          edit={edit}
          log={log}
          actions={
            <>
              {guiding ? <strong className="clock">◷ 00:00</strong> : <Timer />}
              <button
                className="trouble"
                onClick={() => {
                  log("help");
                  H("");
                  M("困った");
                }}
              >
                困った
              </button>
              <button className="go" onClick={() => M("完成しますか？")}>
                完成
              </button>
            </>
          }
        />
        {guiding && <Tour index={tourIndex} move={move} />}
        {modal && (
          <div className="shade">
            <div className="panel" role="dialog" aria-label={modal}>
              <div className="row">
                <h2>{modal === "困った" && hint ? "ヒント" : modal}</h2>
                <button onClick={() => M("")}>閉じる</button>
              </div>
              {modal === "困った" ? (
                hint ? (
                  <p>{hint}</p>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      let d = Object.fromEntries(new FormData(e.currentTarget));
                      if (!String(d.note).trim()) return;
                      issues.push({ ...d, ms: ms(), operation: focus });
                      log("hint", d.category);
                      H(hints[d.category]);
                    }}
                  >
                    <label>
                      どこで迷いましたか？
                      <select name="category">
                        {Object.keys(hints).map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    <textarea
                      required
                      name="note"
                      maxLength={800}
                      aria-label="困った内容"
                      placeholder="困った内容"
                    />
                    <button className="go">ヒントを見る</button>
                  </form>
                )
              ) : (
                <>
                  <p>提出後は編集できません。</p>
                  <button className="go" onClick={finish}>
                    提出して計測終了
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </>
    );
  return (
    <div className="study" key={step}>
      <div className={step === 0 ? "studyCard entryCard" : "studyCard"}>
        {step === 0 ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              let d = Object.fromEntries(new FormData(e.currentTarget));
              W(d);
              S(1);
            }}
          >
            <label>
              名前
              <input
                name="name"
                defaultValue={who.name || ""}
                required
                pattern=".*\S.*"
                maxLength={40}
              />
            </label>
            {["CAD", "CAM"].map((k) => (
              <label key={k}>
                {k}の使用経験
                <select name={k} required defaultValue={who[k] || ""}>
                  <option value="" disabled>
                    選択してください
                  </option>
                  <option>初めて</option>
                  <option>数回</option>
                  <option>よく使う</option>
                </select>
              </label>
            ))}
            <button className="go">次へ</button>
          </form>
        ) : step === 5 ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const r = {
                ...report,
                survey: Object.fromEntries(new FormData(e.currentTarget)),
              };
              R(r);
              S(6);
              download(r);
              send(r);
            }}
          >
            <h1>計測終了　{report.seconds.toFixed(1)} 秒</h1>
            <label>
              難易度
              <select name="difficulty" required defaultValue="">
                <option value="" disabled>
                  選択してください
                </option>
                {["とても簡単", "簡単", "普通", "難しい", "とても難しい"].map(
                  (k) => (
                    <option key={k}>{k}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              感想
              <textarea name="feedback" maxLength={1000} />
            </label>
            <label>
              改善してほしい点
              <textarea name="ideas" maxLength={1000} />
            </label>
            <button className="go">結果を送信・JSONを保存</button>
          </form>
        ) : (
          <>
            <p aria-live="polite">{status}</p>
            <div className="row">
              <button onClick={() => download(report)}>JSONを再保存</button>
              {endpoint && status.startsWith("未") && (
                <button onClick={() => send(report)}>再送</button>
              )}
              <button
                disabled={status === "送信中…"}
                onClick={() => location.reload()}
              >
                次の参加者へ
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Study />);
