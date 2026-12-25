import React, { useState as state, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import Editor, { ToolIcon } from "./app/page";
import { Board, view } from "./app/board";
import { regions, types } from "./lib/cam";
import target from "./target.json";
import "./app/globals.css";
import "./style.css";
const ref = { ...target, reference: true },
  faces = regions(ref.shapes);
const labels = [
  "A　底のある穴　φ38.5 × 深さ5",
  "B　貫通穴　φ18.5 × 深さ24",
  "C　環状溝　幅6 × 深さ8・中央を残す",
  "D　左の段差　幅18.4 × 深さ10",
  "外形　右上の曲線を含めて切り出す",
];
function Model() {
  const [a, set] = state([-0.68, 0.91, 1]),
    pt = useRef(null);
  return (
    <div className="model">
      <div
        className="spin"
        onWheel={(e) =>
          set([a[0], a[1], Math.min(3, Math.max(0.6, a[2] - e.deltaY * 0.002))])
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pt.current = [e.clientX, e.clientY, ...a];
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId) && pt.current) {
            let [x, y, b, t, z] = pt.current;
            set([
              b + (e.clientX - x) * 0.012,
              Math.min(1.57, Math.max(0.1, t + (e.clientY - y) * 0.012)),
              z,
            ]);
          }
        }}
      >
        <div style={{ height: "100%", transform: "scale(" + a[2] + ")" }}>
          <Board
            job={ref}
            faces={faces}
            v={view(ref, a[0], a[1])}
            selected=""
            hover=""
          />
        </div>
      </div>
      <div className="row">
        <button onClick={() => set([a[0], a[1], Math.max(0.6, a[2] - 0.25)])}>
          −
        </button>
        <button onClick={() => set([-0.68, 0.91, 1])}>視点を戻す</button>
        <button onClick={() => set([a[0], a[1], Math.min(3, a[2] + 0.25)])}>
          ＋
        </button>
      </div>
    </div>
  );
}
function Goal() {
  return (
    <>
      <Model />
      <p>上面から加工　／　板厚 24 mm　／　単位 mm</p>
      {labels.map((l) => (
        <div className="spec" key={l}>
          {l}
        </div>
      ))}
      <p>板の周囲に端材が残っていても、部材を切り離せれば完成です。</p>
    </>
  );
}
let start = 0,
  events = [],
  issues = [],
  last = {},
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
    "右の加工ツールを選び、左の図面で面か線をクリックします。深さを入力して「確定」を押します。",
  用語: "ポケットは底を残す加工です。φは直径、貫通は裏まで届く穴を意味します。",
  "穴・溝": "二重円の中央を残すには、図面を拡大して2本の円の間だけを選びます。",
  "外形・段差":
    "段差と外形は別々に設定できます。部材を残すときは「切り残し」で右端の輪郭線を選びます。",
  その他:
    "加工一覧から経路を選ぶと設定を変更できます。意図しない変更は上部の戻る矢印で取り消せます。",
};
const tips = [
  "板を貫通させて穴を開けます。",
  "輪郭の外側を削って部材を残します。",
  "面を指定した深さまで削ります。",
  "線に沿って溝を彫ります。",
  "光で表面に模様を刻みます。",
];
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
        correct: j.t === 24 && [[1],[2],[3,4],[5],[0]][i].every(k=>JSON.stringify(j.shapes[k])===JSON.stringify(target.shapes[k])) && x?.type === o.type && x.depth === o.depth && !x.tabs,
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
      drawingUnchanged:same, complete: same && score === 5 && Object.keys(j.ops).length === 5,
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
  const next = (s) => () => S(s);
  if (step === 4)
    return (
      <>
        <Editor
          job={j}
          edit={edit}
          log={log}
          actions={
            <>
              <Timer />
              <button
                onClick={() => {
                  log("model");
                  M("完成見本");
                }}
              >
                完成見本
              </button>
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
        {modal && (
          <div className="shade">
            <div className="panel" role="dialog" aria-label={modal}>
              <div className="row">
                <h2>{modal}</h2>
                <button onClick={() => M("")}>閉じる</button>
              </div>
              {modal === "完成見本" ? (
                <Goal />
              ) : modal === "困った" ? (
                hint ? (
                  <>
                    <h3>ヒント</h3>
                    <p>{hint}</p>
                    <button className="go" onClick={() => M("")}>
                      作業に戻る
                    </button>
                  </>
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
                      placeholder="知りたかったことや試した操作"
                    />
                    <p>
                      入力中も計測は続きます。内容は最後に結果と一緒に送信します。
                    </p>
                    <button className="go">記録してヒントを見る</button>
                  </form>
                )
              ) : (
                <>
                  <p>提出すると計測を止めます。加工の設定には戻れません。</p>
                  <button className="go" onClick={finish}>
                    この状態で提出する
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </>
    );
  return (
    <div className="study">
      <div className="sheet">
        <div className="brand">
          <img src="./favicon.svg" width="28" /> KIILA CAM{" "}
          <small>操作テスト　/　01</small>
        </div>
        {step === 0 ? (
          <div className="split">
            <div>
              <h1>
                はじめての
                <br />
                CAM体験
              </h1>
              <p>
                図面から、見本と同じ部品を作るための加工を設定します。操作のしやすさを調べるテストです。
              </p>
              <Model />
            </div>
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
                  required
                  pattern=".*\S.*"
                  maxLength={40}
                  placeholder="ニックネーム可"
                />
              </label>
              {["CAD", "CAM"].map((k) => (
                <label key={k}>
                  {k}の使用経験
                  <select name={k} required defaultValue="">
                    <option value="" disabled>
                      選択してください
                    </option>
                    <option>初めて</option>
                    <option>数回</option>
                    <option>よく使う</option>
                  </select>
                </label>
              ))}
              <p>
                名前・経験・時間・操作履歴・入力内容・加工データを改善のために記録し、提出時に
                {endpoint ? "担当者のシートと" : ""}
                端末のJSONに保存します。途中で再読み込みすると記録が消えます。
              </p>
              <button className="go">同意して説明を読む →</button>
            </form>
          </div>
        ) : step < 4 ? (
          <>
            <small>はじめに　{step} / 3　・　約2分　計測前</small>
            {step === 1 ? (
              <>
                <h1>CAMとは？</h1>
                <p>
                  図面のどこを、どんな刃で、どれくらい削るかを決め、機械の動きに変える作業です。ここでは、左の図面で場所を選び、右の立体で仕上がりを確認します。実際の機械は動きません。
                </p>
                <Model />
              </>
            ) : step === 2 ? (
              <>
                <h1>加工ツールを選ぶ</h1>
                {["cut", "keep", "pocket", "trace", "laser"].map((k, i) => (
                  <div className="spec" key={k}>
                    <ToolIcon kind={k} />
                    <b>{types[k]}</b>
                    {tips[i]}
                  </div>
                ))}
                <p>ツールにマウスを重ねると、使い方の図が開きます。</p>
              </>
            ) : (
              <>
                <h1>見本に合わせてみましょう</h1>
                <p>
                  ツールを選択 → 図面で面や線を選択 → 深さを設定 →
                  確定。図面と刃は設定済みです。上の「完成見本」で何度でも見返せます。「困った」からヒントを確認できます。
                </p>
                <Goal />
              </>
            )}
            <div className="row">
              <button onClick={next(step - 1)}>戻る</button>
              <button
                className="go"
                onClick={() => {
                  if (step === 3) {
                    start = Date.now();
                    log("start");
                  }
                  S(step + 1);
                }}
              >
                {step === 3 ? "計測を開始" : "次へ →"}
              </button>
            </div>
          </>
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
            <button className="go">結果を送信してJSONを保存</button>
          </form>
        ) : (
          <>
            <h1>ご協力ありがとうございました</h1>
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
