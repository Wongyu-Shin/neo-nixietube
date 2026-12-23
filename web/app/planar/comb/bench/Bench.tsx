"use client";
import { useState } from "react";
import { Metrics, Range, saveText } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { Switch } from "../Charts";
import cad from "../../comb-cad.json";
import { digits, pct, fmt } from "../model";
import { form, collect, costs, keys, price, type Cost } from "./collect";
import s from "../../../study/study.module.css";
import b from "../comb.module.css";

const won = (n: number) => n.toLocaleString("ko-KR") + "원";
export function PaperCard() {
  const [row, setRow] = useState(1),
    [col, setCol] = useState(1),
    [stage, pick] = useState(2);
  const d = 5 * row + col;
  const x = (col - 2) * 9.6,
    y = row ? 8.6 : -8.6;
  return (
    <div className={s.plot}>
      <Switch
        name="종이를 겹치는 단계"
        options={["A 숫자판", "B 세로 창까지", "C 가로 창까지"]}
        value={stage}
        onChange={pick}
      />
      <svg viewBox="-36 -31 72 63" role="img" aria-label={"두 창으로 숫자 " + d + "을 선택하는 모습"}>
        <rect x="-35" y="-30.5" width="70" height="61" fill="#e4e2dc" rx="1" />
        <rect x="-25" y="-21" width="50" height="42" fill="#191e27" />
        {cad.symbols.map((path, i) => (
          <path key={i} d={path} fill="#ff9e55" fillRule="evenodd" />
        ))}
        {[0, 1, 2, 3, 4].map((j) => (
          <g key={j}>
            <path stroke="#603626" strokeWidth=".35" d={`M${(j - 2) * 9.6} -23 v-3 M${(j - 2) * 9.6} 23v3`} />
            <text style={{ fill: "#482219" }} fontSize="2.5" textAnchor="middle" x={(j - 2) * 9.6} y="-27">
              {j + 1}
            </text>
          </g>
        ))}
        {stage > 0 && (
          <g>
            <path
              d={`M-35 -23h70v46h-70Z M${x - 4.4} -16h8.8v32h-8.8Z`}
              fill="#122535"
              fillRule="evenodd"
              opacity=".92"
            />
            <path d={`M${x} -23v6 M${x} 23v-6`} stroke="#7ce6f3" strokeWidth=".45" />
          </g>
        )}
        {stage > 1 && (
          <path
            d={`M-31 -20H31V20H-31Z M-24.4 ${y - 6.7}h48.8v13.4h-48.8Z`}
            fill="#251d15"
            stroke="#e88f4e"
            strokeWidth=".16"
            fillRule="evenodd"
            opacity=".95"
          />
        )}
        <g fontSize="2.6" textAnchor="middle">
          {["위", "아래"].map((k, i) => (
            <text key={k} style={{ fill: stage ? "#ffe6ba" : "#4f3e39" }} x="31.7" y={i ? 9.6 : -7.6}>
              {k}
            </text>
          ))}
        </g>
      </svg>
      <Switch
        name="B 세로 창 위치"
        options={["1", "2", "3", "4", "5"]}
        value={col}
        onChange={(j) => {
          setCol(j);
          pick(Math.max(1, stage));
        }}
      />
      <Switch
        name="C 가로 창 위치"
        options={["위", "아래"]}
        value={row}
        onChange={(j) => {
          setRow(j);
          pick(2);
        }}
      />
      <p className={s.status}>
        {stage === 0
          ? "맨 아래에 숫자판을 놓습니다."
          : stage === 1
            ? "작은 세로선을 " + (col + 1) + "에 맞추면 " + col + "과 " + (col + 5) + "가 보입니다."
            : "B의 " + (col + 1) + "번 열과 C의 " + (row ? "아래" : "위") + "쪽 창이 만나는 숫자는 " + d + "입니다."}
      </p>
      <p className={b.mute}>
        공간을 아끼려고 종이의 바깥쪽을 잘라 보여 줍니다. 가려진 획의 위치를 따라갈 수 있게 살짝 비치도록 그렸습니다.
        치수는 인쇄용 PDF를 따르세요.
      </p>
    </div>
  );
}

export function Quote() {
  const [items, setItems] = useState<Partial<Record<Cost, string>>>({});
  const [n, setNumber] = useState(3),
    [own, setOwn] = useState(1);
  const [money, setMoney] = useState("50000");
  const get = () => {
    try {
      if (!/^\d+$/.test(money)) return "총예산을 원 단위 숫자로 입력하세요.";
      return price(items, n, own ? n : 0, +money);
    } catch (e) {
      return (e as Error).message;
    }
  };
  const total = get();
  return (
    <div className={s.plot}>
      <h3>국내 한 번 주문할 때 내는 금액</h3>
      <Switch
        name="견적 수량"
        options={["1개", "3개", "6개", "10개"]}
        value={[1, 3, 6, 10].indexOf(n)}
        onChange={(j) => {
          const num = [1, 3, 6, 10][j];
          if (n !== num) {
            setNumber(num);
            setItems({});
          }
        }}
      />
      <Switch name="전도성 유리 준비" options={["업체 견적에 포함", "별도 구입"]} value={own} onChange={setOwn} />
      <p className={b.mute}>
        수량을 바꾸면 이전 견적은 지워집니다. 아래에 선택한 수량 전체의 견적을 적습니다. 업체가 유리를 포함한 경우 밀봉
        항목에 넣습니다.
      </p>
      <div className={b.split}>
        <label className={b.box}>
          비교할 총예산 · 원
          <input
            aria-label="비교할 총예산"
            inputMode="numeric"
            type="text"
            className={b.money}
            value={money}
            onChange={(e) => setMoney(e.target.value)}
          />
        </label>
        <div className={b.box}>
          <div className={b.mute}>유리와 기본 배송료</div>
          <b>
            {typeof total === "string"
              ? "확인 중"
              : own
                ? won(total.glass) + " + " + won(total.delivery)
                : "아래 견적에 포함"}
          </b>
        </div>
        {keys.map((k) => (
          <label key={k} className={b.box}>
            {costs[k]}
            <input
              type="text"
              inputMode="numeric"
              className={b.money}
              aria-label={costs[k]}
              placeholder="견적 미확인"
              value={items[k] ?? ""}
              onChange={(e) => setItems({ ...items, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {typeof total === "string" ? (
        <p role="status" className={s.warn}>
          {total}
        </p>
      ) : (
        <>
          <Metrics
            items={[
              [total.per === null ? "확인한 부분만" : "전체 지출", won(total.known)],
              ["미확인 항목", total.missing.length, "개"],
              [total.gap >= 0 ? "남은 한도" : "이미 초과", won(Math.abs(total.gap))],
              ["한 개당", total.per === null ? "판정 보류" : won(total.per)],
            ]}
          />
          <p className={s.status}>
            {total.gap < 0
              ? "지금 확인한 비용만으로도 상한을 넘습니다."
              : total.missing.length
                ? "빈칸은 무료로 계산하지 않습니다. 아직 합계로 실행 가능성을 판정할 수 없습니다."
                : "입력한 견적은 예산 안에 있습니다. 누락한 공정과 최소 주문 수량을 다시 확인하세요."}{" "}
            무료로 확인했거나 다른 항목에 포함한 경우에만 0을 입력하세요.
          </p>
          <button
            type="button"
            className={b.apply}
            onClick={() =>
              saveText(
                "comb-estimate.csv",
                [
                  "항목,선택 수량,총액 KRW",
                  ...[
                    "비교 예산," + n + "," + money,
                    "별도 구입 유리," + n + "," + total.glass,
                    "유리 배송," + n + "," + total.delivery,
                  ],
                  ...keys.map((k) => costs[k] + "," + n + "," + (items[k]?.trim() ?? "")),
                  "확인한 비용," + n + "," + total.known,
                ].join("\r\n"),
              )
            }
          >
            입력한 견적 CSV 저장
          </button>
        </>
      )}
    </div>
  );
}

export function Contacts() {
  const [joint, setJoint] = useState(99),
    [seal, update] = useState(95);
  const chance = ((joint / 100) ** 20 * seal) / 100;
  return (
    <div className={s.plot}>
      <h3>접합부 하나의 불량이 왜 비쌀까</h3>
      <Range name="각 접합부가 정상일 가정" min={90} max={100} step={0.1} value={joint} onChange={setJoint} unit="%" />
      <Range name="나머지 공정이 정상일 가정" min={50} max={100} value={seal} onChange={update} unit="%" />
      <div className={b.contact}>
        {digits.map((i) => (
          <div key={i}>
            <span>{2 * i + 1}</span>
            <i style={{ height: pct((joint / 100) ** (2 * i + 2)), background: "#86cfde" }} />
            <span>{2 * i + 2}</span>
          </div>
        ))}
      </div>
      <p className={b.mute}>한 쌍의 번호가 한 가닥입니다. 하늘색 높이는 그 선의 양끝까지 모두 정상일 확률입니다.</p>
      <Metrics
        items={[
          ["완성품 한 개가 정상", pct(chance)],
          ["3개 중 하나 이상 정상", pct(1 - (1 - chance) ** 3)],
          ["3개 전부 정상", pct(chance ** 3)],
          ["양품당 평균 시도", fmt(1 / chance), "회"],
        ]}
      />
      <p className={b.mute}>
        각 접합과 각 시편의 결과가 서로 독립이라고 놓은 가정입니다. 같은 지그의 위치 오차가 반복되는 공통 불량에서는 이
        계산이 통하지 않습니다. 견적은 실제 지불하는 수량으로 비교합니다.
      </p>
    </div>
  );
}

export function Review() {
  const [stage, set] = useState(0),
    [text, change] = useState(""),
    [error, fail] = useState(""),
    [demo, setDemo] = useState(false);
  const pilot = stage === 0;
  const parse = () => {
    if (!text.trim()) return null;
    try {
      return collect(pilot, text);
    } catch (e) {
      return (e as Error).message;
    }
  };
  const roll = parse();
  const edit = (v: string) => {
    fail("");
    change(v);
  };
  return (
    <div className={s.plot}>
      <h3>같은 시편에서 시간이 지난 뒤 달라진 것</h3>
      <Switch
        name="시편 범위"
        options={["한 열의 1과 6", "열 숫자 전체"]}
        value={stage}
        onChange={(i) => {
          if (stage !== i) {
            set(i);
            edit("");
            setDemo(false);
          }
        }}
      />
      <p className={b.mute}>
        시편 3개에서 각각 처음, 24시간, 100시간에 기록합니다. {pilot ? "18행" : "90행"}을 모두 써야 비교할 수 있습니다.
        시험 범위를 바꾸면 입력이 지워집니다.
      </p>
      <div className={b.toggle}>
        <button type="button" onClick={() => saveText(pilot ? "comb-pair.csv" : "comb-panel.csv", form(pilot))}>
          빈 양식 받기
        </button>
        <button
          type="button"
          onClick={() => {
            edit(form(pilot, true));
            setDemo(true);
          }}
        >
          연습값 불러오기
        </button>
        <button
          type="button"
          onClick={() => {
            edit("");
            setDemo(false);
          }}
        >
          입력 지우기
        </button>
      </div>
      <input
        key={stage}
        aria-label="시편 측정 CSV 열기"
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const f = e.currentTarget.files?.[0];
          if (!f) return;
          e.currentTarget.value = "";
          change("");
          setDemo(false);
          if (f.size > 150000) return fail("파일은 150 kB 이하여야 합니다.");
          try {
            edit(await f.text());
          } catch {
            fail("읽지 못한 파일입니다.");
          }
        }}
      />
      <p className={b.mute}>이 탭에서만 읽습니다. 숫자는 소수점으로 적고, 단위와 쉼표는 수치에 붙이지 마세요.</p>
      <textarea
        aria-label="밀봉 시편 측정표"
        rows={6}
        spellCheck={false}
        placeholder="첫 줄을 포함해 CSV를 붙여 넣으세요."
        maxLength={150000}
        value={text}
        onChange={(e) => edit(e.target.value)}
      />
      {demo && <p className={s.warn}>연습용 가상 기록입니다. 시편 2의 숫자 6에 변화가 있습니다.</p>}
      {error && (
        <p className={s.warn} role="status">
          {error}
        </p>
      )}
      {typeof roll === "string" ? (
        <p role="status" className={s.warn}>
          {roll}
        </p>
      ) : (
        roll && (
          <>
            <p className={s.status} role="status">
              {roll.complete.length}개 기록 중 {roll.fail.length}개가 재검토 대상입니다.{" "}
              {roll.fail.length
                ? "아래에서 해당 시편, 원인과 불확도를 확인하세요."
                : "지정한 광학·전압·전환 조건에서 이탈을 찾지 못했습니다. 기밀과 안전 검사 결과는 별도입니다."}
            </p>
            <Metrics
              items={[
                ["표시 전압 최대", fmt(roll.maxV, 3), "V"],
                ["열선 전력 최대", fmt(roll.maxW, 3), "W"],
                ["가장 느린 전환", fmt(roll.maxMs, 2), "ms"],
                ["조도", fmt(roll.lux, 1), "lx"],
              ]}
            />
            {roll.fail.length > 0 && (
              <Grid
                heads={["시편 / 숫자 / 시간", "대비 하한", "초기 대비 광량 하한", "다시 볼 항목"]}
                rows={roll.fail.map((x) => [
                  x.u + " / " + x.d + " / " + x.h + " h",
                  x.contrast === null ? "미확인" : fmt(x.contrast) + "배",
                  x.retained === null ? "미확인" : pct(x.retained),
                  x.faults.join(", "),
                ])}
              />
            )}
            <button
              type="button"
              className={b.apply}
              onClick={() =>
                saveText(
                  (demo ? "example-" : "") + "comb-readout.csv",
                  [
                    "unit,digit,hours,contrast_lower,retained_lower,review",
                    ...roll.complete.map((x) =>
                      [x.u, x.d, x.h, x.contrast, x.retained, x.faults.join(" · ")].join(","),
                    ),
                  ].join("\r\n"),
                )
              }
            >
              판정 기록 받기
            </button>
          </>
        )
      )}
    </div>
  );
}
