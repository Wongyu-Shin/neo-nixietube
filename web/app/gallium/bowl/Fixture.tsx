"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { cradle, nominal, net } from "./sleeve";
import { targets } from "./paperRay";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "../cups/cups.module.css";

function download(content: string, type: string, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export function Fold() {
  const [stock, change] = useState(nominal);
  const { inside, foot, roof, length, step, top, plate } = cradle(stock);
  const X = (x: number) => 156 + (x / inside) * 254,
    Y = (z: number) => 265 - (z / inside) * 254;
  const shape = (q: number[][]) => q.map(([x, z]) => X(x) + "," + Y(z)).join(" ");
  return (
    <div className={s.lab} data-bowl="fold">
      <div className={s.head}>
        <b>가지고 있는 판에 맞춰 받침 접기</b>
        <span>두 판의 폭과 두께는 같게</span>
      </div>
      <div className={b.aim}>
        <svg
          className={b.diagram}
          viewBox="0 0 312 305"
          role="img"
          aria-label="종이 삼각 받침 안에 들어가는 두 판과 굵은 반사면"
        >
          <polygon
            points={shape([
              [0, 0],
              [-inside / 2, roof],
              [inside / 2, roof],
            ])}
            fill="none"
            stroke="#92acbf"
            strokeWidth="3"
          />
          {plate.map((a, i) => (
            <g key={i}>
              <polygon points={shape(a)} fill="#223744" stroke="#b3bcc7" strokeWidth=".9" />
              <polyline points={shape(a.slice(0, 2))} fill="none" stroke="#6fe4d1" strokeWidth="3.2" />
              <circle cx={X(a[3][0])} cy={Y(a[3][1])} r="3.5" fill="#ffac70" />
            </g>
          ))}
          <path d={"M156 " + Y(step) + "V" + Y(top)} strokeDasharray="4 5" stroke="#628191" />
          <text x="156" y="27" textAnchor="middle">
            윗면 여유 {f(roof - top, 1)} mm
          </text>
          <text x="156" y="96" textAnchor="middle" data-bold="">
            60°
          </text>
          <text x="156" y="288" textAnchor="middle" data-small="">
            두 판이 만나는 높이 {f(step, 1)} mm
          </text>
        </svg>
        <div>
          <Range
            name="받침에 들어갈 폭"
            value={stock.w}
            min={18}
            max={42}
            step={0.5}
            unit="mm"
            onChange={(w) => change({ ...stock, w })}
          />
          <Range
            name="받침에 들어갈 길이"
            value={stock.l}
            min={80}
            max={210}
            unit="mm"
            onChange={(l) => change({ ...stock, l })}
          />
          <Range
            name="판 한 장과 뒷받침 두께"
            value={stock.t}
            min={0.5}
            max={4}
            step={0.05}
            unit="mm"
            onChange={(t) => change({ ...stock, t })}
          />
          <Range
            name="종이 두께"
            min={0.05}
            max={0.6}
            step={0.05}
            value={stock.paper}
            unit="mm"
            onChange={(paper) => change({ ...stock, paper })}
          />
          <Range
            name="윗면 여유"
            min={0.5}
            max={1.5}
            step={0.1}
            value={stock.free}
            unit="mm"
            onChange={(free) => change({ ...stock, free })}
          />
        </div>
      </div>
      <Metrics
        items={[
          ["접는 선 간격", f(length, 2), "mm"],
          ["접는 선에서 판까지", f(foot, 2), "mm"],
          ["안쪽 한 변", f(inside, 2), "mm"],
        ]}
      />
      <div className={c.actions}>
        <button
          onClick={() =>
            download(net(stock), "image/svg+xml;charset=utf-8", "sleeve-" + stock.w + "x" + stock.l + ".svg")
          }
        >
          A4 받침 전개도 SVG 저장
        </button>
        <button onClick={() => change(nominal)}>26 × 160 × 3 mm로</button>
      </div>
      <p className={u.rule}>
        청록색은 마주 보는 반사면입니다. 판의 주황색 모서리를 전개도에서 청록색 칸의 V 쪽 긴 변에 맞춥니다.
        거울이 만나는 위치는 종이 맨 아래에서 {f(step, 2)} mm 높습니다. 광학 표적과 카메라의 기준 높이는
        여기서부터 잽니다.
      </p>
      <p className={s.note}>
        반사면이 맨 앞에 있는 직사각형 판을 가정합니다. 양면테이프를 뒤에 고르게 댔다면 판 두께에 더합니다.
        접힌 자국의 반경, 종이 압축과 모서리 덮개에 따라 달라지므로 마른 조립 뒤 두 반사면의 간격부터
        확인하세요.
      </p>
    </div>
  );
}

const plans = {
  keep: [0, 0, 0, 0],
  school: [1700, 1, 3500, 0],
  gloss: [6100, 2, 3000, 0],
} as const;
const presets = { keep: "가지고 있는 판", school: "만화경 꾸러미", gloss: "검은 판 두 장" };
const won = (n: number) => n.toLocaleString("ko-KR");
export function Budget() {
  const [key, set] = useState<keyof typeof plans>("school");
  const [limit, budget] = useState(20000);
  const [inputs, edit] = useState<string[]>(plans.school.map(String));
  const [pair, verified] = useState(false),
    [cost, quoted] = useState(false);
  const ok = inputs.every((a, i) => /^\d{1,8}$/.test(a) && +a <= (i === 1 ? 50 : 9999999));
  const [price, quantity, post, supplies] = inputs.map(Number);
  const total = price * quantity + post + supplies;
  return (
    <div className={s.lab} data-bowl="cost">
      <div className={s.head}>
        <b>두 판으로 해 보는 첫 시험</b>
        <span>가정용 · 금속과 전원 없음</span>
      </div>
      <Switch
        name="비용 출발점"
        value={key}
        options={presets}
        change={(k) => {
          set(k);
          edit(plans[k].map(String));
          verified(false);
          quoted(false);
        }}
      />
      <div className={b.fields}>
        {[
          "판 또는 세트 단가 (원)",
          "구매 수량 (개)",
          "한 번에 내는 배송비 (원)",
          "인쇄·종이·테이프 등 (원)",
        ].map((name, i) => (
          <label key={i}>
            {name}
            <input
              type="text"
              inputMode="numeric"
              value={inputs[i]}
              aria-label={name}
              onChange={(e) => {
                const v = inputs.slice();
                v[i] = e.currentTarget.value;
                edit(v);
                quoted(false);
              }}
            />
          </label>
        ))}
      </div>
      <Range
        name="가정 시험 예산"
        min={0}
        max={100000}
        value={limit}
        step={500}
        format={won}
        unit="원"
        onChange={budget}
      />
      <label className={b.check}>
        <input type="checkbox" checked={pair} onChange={(e) => verified(e.currentTarget.checked)} />
        같은 치수의 모서리가 안전한 평판 두 장을 확보할 수 있습니다.
      </label>
      <label className={b.check}>
        <input type="checkbox" checked={cost} onChange={(e) => quoted(e.currentTarget.checked)} />
        실제 규격 가격과 배송비, 소모품을 확인했습니다.
      </label>
      {ok ? (
        <>
          <Metrics
            items={[
              ["시험 예상 합계", won(total), "원"],
              [total <= limit ? "남는 금액" : "초과 금액", won(Math.abs(limit - total)), "원"],
              ["확인한 항목", Number(pair) + Number(cost), "/ 2"],
            ]}
          />
          <p className={total <= limit && pair && cost ? u.read : u.warn}>
            {total > limit
              ? "예산을 넘습니다."
              : pair && cost
                ? "입력한 비용과 판 확보 조건을 통과했습니다. 다음은 인쇄 시험입니다."
                : "입력한 예산 안에 있습니다. 두 판 확보와 비용을 확인하기 전까지 판정은 보류합니다."}
          </p>
        </>
      ) : (
        <p role="alert" className={u.warn}>
          금액은 0~9,999,999원, 수량은 0~50 범위의 정수로 입력하세요. 쉼표와 빈칸을 빼 주세요.
        </p>
      )}
      <p className={s.note}>
        단가와 배송비는 출발값입니다. 자, 카메라, 종이와 테이프가 있으면 추가 지출만 적습니다. 수량 0은 판을
        보유한 경우입니다. 맞춤 가공과 합금 포함 장치의 가격은 따로 견적을 받아야 합니다.
      </p>
    </div>
  );
}

const options = [
  ["", "미관찰"],
  ["0", "분리"],
  ["1", "한 쌍"],
  ["2", "두 쌍"],
  ["3", "세 쌍"],
  ["lost", "상 누락·겹상"],
];
export function Journal() {
  const [rows, set] = useState(targets.map(() => ""));
  const [wm, width] = useState(26),
    [lm, length] = useState(160),
    [gap, space] = useState(6),
    [eye, position] = useState(235),
    [x, lateral] = useState(0.8),
    [z, up] = useState(11);
  const [mat, kind] = useState("unknown");
  const count = rows.filter(Boolean).length;
  const stable = rows.slice(8).every((a) => a === "0");
  const valid =
    eye > lm + gap &&
    count === 12 &&
    !rows.includes("lost") &&
    stable &&
    rows[0] === "0" &&
    rows[4] === "0" &&
    [0, 4].every((i) => rows[i + 3] === "3" && [1, 2, 3].every((j) => +rows[i + j] >= +rows[i + j - 1]));
  function exportCSV() {
    const content = [
      "id,wheel_deg,phase_deg,plate,side_mm,length_mm,gap_mm,eye_mm,x_mm,z_mm,pairs",
      ...targets.map(([id, theta, lag], i) =>
        [id, theta, Math.min(theta, lag), mat, wm, lm, gap, eye, x, z, rows[i]].join(","),
      ),
    ];
    download(content.join("\r\n") + "\r\n", "text/csv;charset=utf-8", "paper-mirror.csv");
  }
  return (
    <div className={s.lab} data-bowl="record">
      <div className={s.head}>
        <b>한 위치에서 표적 열두 개 비교</b>
        <span>관찰 {count} / 12</span>
      </div>
      <Switch<string>
        name="관찰한 재료"
        value={mat}
        options={{ unknown: "종류 모름", black: "검은 유광판", front: "전면 반사", back: "후면 반사" }}
        change={kind}
      />
      <div className={s.two}>
        <Range name="기록할 판의 폭" min={12} max={55} step={0.5} value={wm} unit="mm" onChange={width} />
        <Range name="기록할 판의 길이" min={60} max={310} value={lm} unit="mm" onChange={length} />
        <Range name="기록할 뒤쪽 간격" min={1} max={20} value={gap} unit="mm" onChange={space} />
        <Range name="기록할 표적부터 눈까지" min={86} max={430} value={eye} unit="mm" onChange={position} />
        <Range name="기록할 눈의 가로" min={-8} max={8} step={0.1} value={x} unit="mm" onChange={lateral} />
        <Range name="기록할 눈의 높이" min={3} max={25} step={0.1} value={z} unit="mm" onChange={up} />
      </div>
      <div className={b.records}>
        {targets.map(([a, t], i) => (
          <label key={a}>
            {a} · {t}°
            <select
              aria-label={a + "에서 닿은 쌍"}
              value={rows[i]}
              onChange={(e) => {
                const v = rows.slice();
                v[i] = e.currentTarget.value;
                set(v);
              }}
            >
              {options.map(([v, k]) => (
                <option key={v} value={v}>
                  {k}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className={valid ? u.read : u.warn}>
        {eye <= lm + gap
          ? "눈 위치가 관 안입니다. 종이에서부터 다시 재세요."
          : rows.includes("lost")
            ? "빠지거나 두 겹으로 보이는 상이 있습니다. 판의 방향과 모서리를 확인하세요."
            : count < 12
              ? "나머지 표적을 확인하세요. 아직 판정하지 않습니다."
              : !stable
                ? "고정 원에서도 겹쳐 보였습니다. 정렬, 휨, 뒷면 반사를 확인하세요."
                : valid
                  ? "A와 B에서 분리된 여섯 점이 점차 세 쌍으로 모입니다. C는 내내 떨어져 있습니다. 선택한 시야에서 두 움직임을 구별했습니다."
                  : "나중에 놓은 점이 앞선 점보다 더 떨어지거나, 첫 칸과 마지막 칸이 예상과 다릅니다. 실측 치수로 위 화면을 맞추고 같은 위치에서 반복하세요."}
      </p>
      <div className={c.actions}>
        <button disabled={!count || eye <= lm + gap} onClick={exportCSV}>
          관찰표 CSV 저장
        </button>
        <button disabled={!count} onClick={() => set(targets.map(() => ""))}>
          관찰값만 지우기
        </button>
      </div>
      <p className={s.note}>
        전체 관찰의 임시 통과 기준입니다. A와 B 모두 0쌍에서 3쌍까지 줄어드는 구간 없이 가고, C는 늘
        0쌍입니다. 크기가 작으면 보기 쉬운 정도를 따로 기록하세요. 미관찰 칸은 비워 내보냅니다. 새로고침 전에
        저장하세요.
      </p>
    </div>
  );
}
