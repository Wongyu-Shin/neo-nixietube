"use client";
import { useState } from "react";
import Link from "next/link";
import { Grid } from "../lab/ui";
import { Metrics, saveText } from "../study/Controls";
import s from "../study/study.module.css";
import {
  exportRows,
  importRows,
  initial,
  kinds,
  order,
  outcomes,
  overview,
  total,
  valid,
  type Order,
  type Kind,
  type Observation,
  type Outcome,
} from "./kits";
import { shuffle } from "./trials";
const money = (v: number) => v.toLocaleString("ko-KR") + "원";
export function Basket() {
  const [state, set] = useState<Order>(initial);
  const calc = total(state);
  const change = (p: Partial<Order>) => set((r) => ({ ...r, ...p }));
  const { chosen, costs } = state;
  return (
    <div className={s.budget}>
      <div className={s.toolbar}>
        {(Object.keys(kinds) as Kind[]).map((key) => (
          <button
            key={key}
            aria-pressed={chosen.includes(key)}
            onClick={() =>
              change({ chosen: chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key] })
            }
          >
            {kinds[key]}
          </button>
        ))}
        <button onClick={() => set(initial)}>기본값</button>
      </div>
      {chosen.includes("one") && chosen.includes("two") && (
        <p>
          <label>
            <input
              type="checkbox"
              checked={state.separate}
              onChange={(e) => change({ separate: e.target.checked })}
            />
            프리즘 한 개 시험 후 나머지 한 개를 따로 주문
          </label>
        </p>
      )}
      <div className={s.panes}>
        {calc.lines.map(({ key, units }) => (
          <label key={key}>
            {order[key][0]} × {units}
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={99999999}
              value={costs[key]}
              onChange={(e) => change({ costs: { ...costs, [key]: e.target.value } })}
            />
          </label>
        ))}
        <label>
          총한도 · 원
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={99999999}
            value={state.cap}
            onChange={(e) => change({ cap: e.target.value })}
          />
        </label>
      </div>
      {calc.valid && (
        <Metrics
          items={[
            ["장바구니", money(calc.base)],
            ["15% 여유 포함", money(calc.sum)],
            [calc.remaining >= 0 ? "남은 예산" : "초과", money(Math.abs(calc.remaining))],
          ]}
        />
      )}
      <p className={s.status} role="status">
        {!calc.valid
          ? "항목마다 0 이상 8자리 이하의 원 단위 정수를 입력하세요."
          : !chosen.length
            ? "위에서 한 가지 이상 선택하세요."
            : calc.remaining < 0
              ? "한도를 넘습니다. 한 가지 효과만 먼저 시험하거나 배송비를 확인하세요."
              : "설정한 한도 안입니다. 결제 전에 규격과 최소 수량을 확인하세요."}
      </p>
      <div className={s.toolbar}>
        <button
          disabled={!calc.valid || !chosen.length}
          onClick={() =>
            saveText(
              "home-kit.csv",
              [
                "item,quantity,unit_krw,subtotal_krw",
                ...calc.lines.map((r) => [order[r.key][0], r.units, r.price, r.subtotal].join(",")),
                "합계와 15% 여유,,," + calc.sum,
                "총한도,,," + state.cap,
              ].join("\r\n"),
            )
          }
        >
          선택한 비용표 CSV
        </button>
      </div>
      <p className={s.quiet}>
        프리즘 두 개 중 한 개는 물방울 시험에 재사용합니다. 글리세린 한 병과 공통 소모품도 한 번만 합산합니다.
        새로 필요하거나 쓰고 버리는 물품은 추가 금액에 넣으세요. 이미 보유한 물품과 해당 배송비는 각각 0으로
        바꿉니다.
      </p>
    </div>
  );
}

const first: Observation = { card: "A", distance: 30, status: "yes", mm: "", time: "" };
export function Notebook() {
  const [records, set] = useState<Observation[]>([]),
    [form, update] = useState(first),
    [error, fail] = useState(""),
    [seq, next] = useState<("A" | "B")[]>([]);
  const recent = records.at(-1);
  const stop = records.some((x) => x.status === "stop");
  function add(status: Outcome) {
    const row = { ...form, status };
    if (stop || records.length >= 5000) return;
    if (!valid(row)) {
      fail("지름과 시간은 비워 두거나 소수점 아래 세 자리 이내의 양수를 쓰세요.");
      return;
    }
    set((old) => [...old, row]);
    fail("");
    const queue = seq.slice(1);
    update({ ...form, card: queue[0] ?? form.card, mm: "", time: "" });
    next(queue);
  }
  function random() {
    const cards = shuffle<"A" | "B">(["A", "A", "A", "A", "A", "B", "B", "B", "B", "B"]);
    next(cards);
    update({ ...form, card: cards[0] });
    fail("");
  }
  async function read(file: File) {
    try {
      if (file.size > 500000) throw Error("500 kB 이하 파일만 지원합니다.");
      const parsed = importRows(await file.text());
      if (!parsed.length) throw Error("저장된 행이 없습니다.");
      if (records.length) throw Error("작성 중인 기록이 있어 불러오기를 취소했습니다.");
      set(parsed);
      fail("");
      next([]);
    } catch (err) {
      fail(err instanceof Error ? err.message : "파일을 확인하세요.");
    }
  }
  return (
    <div className={s.plot}>
      <div className={s.deck}>
        <h3>기포 한 개씩 기록하기</h3>
        <p className={s.quiet}>
          이 탭에서만 보관합니다. 닫기 전 CSV로 내려받으면 다음에 이어서 기록할 수 있습니다. 불러오기도 이
          기기에서 처리합니다.
        </p>
        <div className={s.toolbar}>
          <button disabled={stop} onClick={random}>
            A와 B를 다섯 번씩 섞기
          </button>
          {seq.length > 0 && <button onClick={() => next([])}>순서 해제 · {seq.length}회 남음</button>}
        </div>
        <p>
          이번 배치는{" "}
          <b>
            {form.card} · {form.distance} cm
          </b>
          입니다. 관찰자가 무늬를 모르게 하려면 조작자만 화면을 봅니다.
        </p>
        <div className={s.panes}>
          <label>
            가림판
            <select
              disabled={!!seq.length}
              value={form.card}
              onChange={(e) => update({ ...form, card: e.target.value as "A" | "B" })}
            >
              <option>A</option>
              <option>B</option>
            </select>
          </label>
          <label>
            관찰 거리
            <select
              value={form.distance}
              onChange={(e) => update({ ...form, distance: +e.target.value as 30 | 100 })}
            >
              <option value={30}>30 cm</option>
              <option value={100}>1 m</option>
            </select>
          </label>
          <label>
            지름 · mm · 선택
            <input
              type="number"
              min="0"
              step=".01"
              value={form.mm}
              onChange={(e) => update({ ...form, mm: e.target.value })}
            />
          </label>
          <label>
            40 mm 이동 · 초 · 선택
            <input
              type="number"
              min="0"
              step=".01"
              value={form.time}
              onChange={(e) => update({ ...form, time: e.target.value })}
            />
          </label>
        </div>
        <p>가장 가까운 결과를 누르면 한 번 저장됩니다.</p>
        <div className={s.toolbar}>
          {(Object.keys(outcomes) as Outcome[]).map((k) => (
            <button key={k} disabled={stop || records.length >= 5000} onClick={() => add(k)}>
              {outcomes[k]}
            </button>
          ))}
        </div>
        <p role="status" className={s.status}>
          {stop
            ? "시험을 중단했습니다. 누출·고정 문제를 해결한 뒤 새 기록을 시작하세요."
            : recent
              ? records.length +
                "번째 · " +
                recent.card +
                " · " +
                recent.distance +
                " cm · " +
                outcomes[recent.status]
              : "저장한 기록이 없습니다."}
        </p>
        {error && (
          <p role="alert" className={s.warn}>
            {error}
          </p>
        )}
        <Grid
          heads={["거리·무늬", "띠가 움직임 / 전체", "벽에 붙음", "통과 시간 중앙값"]}
          rows={[30, 100].flatMap((d) =>
            (["A", "B"] as const).map((k) => {
              const u = overview(records, k, d);
              return [
                d + " cm · " + k,
                u.hit + " / " + u.count,
                u.stuck,
                u.median === null ? "—" : u.median.toFixed(2) + "초",
              ];
            }),
          )}
        />
        <div className={s.toolbar}>
          <button
            disabled={!recent}
            onClick={() => {
              if (recent) {
                update(recent);
                set(records.slice(0, -1));
                next([]);
                fail("");
              }
            }}
          >
            직전 입력 취소
          </button>
          <button disabled={!recent} onClick={() => saveText("p0-observations.csv", exportRows(records))}>
            관찰 CSV 저장
          </button>
        </div>
        {!recent && (
          <label className={s.file}>
            저장한 관찰 CSV 불러오기
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0];
                if (f) void read(f);
                e.currentTarget.value = "";
              }}
            />
          </label>
        )}
        <p className={s.quiet}>
          중단과 벽에 붙은 시도는 통과 시간에서 제외하고 전체 횟수에는 남깁니다.{" "}
          <Link href="/prism/bubble#time">크기별 예상 시간</Link>과 비교하세요. 방울 크기가 한 무늬에서만
          작으면 같은 크기끼리 다시 비교합니다.
        </p>
      </div>
    </div>
  );
}
