import React, { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import Editor from "./app/page";
import { Tour, stops, practice } from "./app/tour";

import target from "./target.json";
import "./app/globals.css";
import "./style.css";
import { assess } from "./lib/assessment";
import { Results } from "./app/results";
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
  const ended = React.useRef(false);
  function edit(n, preview = false) {
    for (let id of new Set([...Object.keys(j.ops), ...Object.keys(n.ops)])) {
      let o = n.ops[id];
      if (JSON.stringify(o) !== JSON.stringify(j.ops[id]))
        log(!o ? "delete" : j.ops[id] ? "change" : "add", { id, op: o });
    }
    if (n.shapes !== j.shapes) log("drawing");
    if (n.bit !== j.bit) log("bit", n.bit);
    J(n);
    if (!preview && Object.keys(n.ops).length === 5 && assess(n).complete)
      finish(n, "automatic");
  }
  function finish(job, reason) {
    if (ended.current) return;
    ended.current = true;
    log("finish", reason);
    R({
      ...assess(job),
      finishReason: reason,
      ...who,
      id: crypto.randomUUID(),
      startedAt: new Date(start).toISOString(),
      seconds: events.at(-1).ms / 1000,
      events: [...events],
      issues,
      operationMs: spent,
      job,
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
  const [demo, setDemo] = state(practice);
  const [attempt, restart] = state(0);
  const stop = stops[tourIndex];
  function practiceEvent(action: string, value: string) {
    if (stop.action === action && stop.value === value) showStop(tourIndex + 1);
  }
  function practiceEdit(next) {
    setDemo(next);
    if (stop.action === "depth" && next.ops.C?.depth === 4)
      showStop(tourIndex + 1);
  }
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
    if (i <= tourIndex) {
      const ops = { ...demo.ops };
      delete ops[["A", "B", "C"][stop.lesson - 1]];
      setDemo({ ...practice, ops });
      restart(attempt + 1);
    }
    showStop(i);
  }
  if (guiding || step === 4)
    return (
      <>
        <Editor
          guiding={guiding}
          key={guiding ? "practice-" + attempt : "test"}
          interactive={guiding && !!stop.action}
          job={guiding ? demo : j}
          edit={guiding ? practiceEdit : edit}
          log={guiding ? practiceEvent : log}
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
              <button className="go" onClick={() => M("提出しますか？")}>
                提出
              </button>
            </>
          }
        />
        {guiding && <Tour key={attempt} index={tourIndex} move={move} />}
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
                  <button className="go" onClick={() => finish(j, "manual")}>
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
            <h1>
              {report.finishReason === "automatic" ? "完成" : "計測終了"}　
              {report.seconds.toFixed(1)} 秒
            </h1>
            <Results result={report} />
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
            <Results result={report} />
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
