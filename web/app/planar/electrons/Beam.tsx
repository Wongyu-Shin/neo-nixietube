"use client";
import { Fragment, useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import { Figure, Grid } from "../../lab/ui";
import b from "./beam.module.css";
import data from "../events.json";
import levels from "../spectrum.json";
import { spectrum, pct, outcomes, luminance, planeCorrection, choices, rowsName, world } from "./model";

type Trial = (typeof data.planes)[number];
const value = (x: number) => (x >= 10 ? x.toFixed(2) : x.toPrecision(3));
const stripOptions = Object.fromEntries([0, 1, 3, 4, 6].map((v) => [v, rowsName(v)]));
function Fate({ r }: { r: Trial }) {
  const events = outcomes(r);
  return (
    <>
      <div className={b.bar} aria-hidden>
        {events.map(([k, n, color]) => (
          <i key={k} style={{ background: color, width: pct(n / r.n, 6) }} />
        ))}
      </div>
      <div className={b.leg}>
        {events.map(([k, n, color]) => (
          <Fragment key={k}>
            <span>
              <i style={{ background: color }} />
              {k}
            </span>
            <span>{n.toLocaleString("ko-KR")}</span>
            <span>{pct(n / r.n, 3)}</span>
          </Fragment>
        ))}
      </div>
    </>
  );
}
export function Energy() {
  const [p, pressure] = useState("12"),
    [v, volts] = useState("24");
  const [panel, show] = useState("label");
  const rows = panel === "label" ? data.response : data.planes;
  const r = rows.find((a) => a.p === +p && a.v === +v)!;
  const lines = spectrum(r.bands, r.n);
  const [selection, select] = useState("all");
  const view = lines.filter((t) => selection === "all" || t.level === +selection);
  const max = Math.max(1, ...lines.map((l) => l.count));
  const lux = Math.max(0.00001, ...lines.map((l) => l.efficacy));
  const lit = view.reduce((s, c) => s + c.efficacy, 0);
  return (
    <div className={s.plot}>
      <Choice
        name="전자가 움직일 공간"
        value={panel}
        options={{ label: "숫자 8 위 가로선 네 줄", plate: "가득 찬 평행판 두 장" }}
        onChange={show}
      />
      <div className={s.panes}>
        <Choice
          name="두 면의 최대 전위차"
          value={v}
          options={choices([19, 20, 21, 22, 24, 27, 30], " V")}
          onChange={volts}
        />
        <Choice
          name="순수 네온 압력"
          value={p}
          options={choices([4, 8, 12, 16, 24], " Torr")}
          onChange={pressure}
        />
      </div>
      <Metrics
        items={[
          ["3p로 간 비율", pct(r.first3p / r.n, 3)],
          ["첫 이온화", pct(r.ionization / r.n, 3)],
          ["전체 3p 광속 환산", value(r.flux), "lm/A"],
        ]}
      />
      <p>
        전자 {r.n.toLocaleString("ko-KR")}개를 출발시켰습니다. 방향이 바뀌는 탄성 충돌은 계속 따라갑니다. 아래
        항목 중 하나가 먼저 일어날 때까지 셉니다.
      </p>
      <Fate r={r} />
      <p className={s.quiet}>
        이 중 시간 안에 끝나지 않은 전자는 {r.timeout.toLocaleString("ko-KR")}개입니다.{" "}
        {panel === "plate"
          ? "평판 전체에 걸친 균일장으로 비교합니다."
          : "숫자가 있는 한 칸 위에서만 전자를 냅니다. 다른 아홉 전극은 10 V입니다."}
      </p>
      <Choice
        name="빛을 내는 출발 상태"
        value={selection}
        onChange={select}
        options={Object.fromEntries([
          ["all", "3p 상태 10개"],
          ...levels.levels.map((q) => [q.level, "2p" + (10 - q.level) + " · " + q.ev.toFixed(3) + " eV"]),
        ])}
      />
      <div className={s.plate}>
        <svg
          viewBox="0 0 620 280"
          role="img"
          aria-label="가로축은 파장, 파란 선은 광자 수, 주황 선은 같은 빛이 주는 광속의 상대 크기"
        >
          {[520, 560, 600, 640, 680, 720, 760, 800].map((n) => (
            <g key={n} transform={"translate(" + (45 + (n - 520) * 1.76) + " 0)"}>
              <path d="M0 30V230" stroke="#242b33" />
              <text y={258} textAnchor="middle" fontSize="16">
                {n}
              </text>
            </g>
          ))}
          {[0, 1].map((i) => (
            <line key={i} x1={37} x2={590} y1={112 + 118 * i} y2={112 + 118 * i} stroke="#37404b" />
          ))}
          {view.map((l) => (
            <g key={l.air_nm} transform={"translate(" + (45 + (l.air_nm - 520) * 1.76) + " 0)"}>
              <path d={"M0 112v-" + (l.count / max) * 77} strokeWidth={3.4} stroke="#83c8df" />
              <path d={"M0 230v-" + (l.efficacy / lux) * 77} strokeWidth={3.4} stroke="#ff8546" />
              <title>
                {l.air_nm.toFixed(2) +
                  " nm · " +
                  l.count.toFixed(1) +
                  "개 · " +
                  l.efficacy.toFixed(5) +
                  " lm/A"}
              </title>
            </g>
          ))}
          <text x="14" y="23" fontSize="17">
            광자 수
          </text>
          <text x="14" y="142" fontSize="17">
            광속
          </text>
          <text x="577" y="258" fontSize="16">
            nm
          </text>
        </svg>
      </div>
      <p className={s.quiet}>
        위아래 그래프는 각각 해당 조건의 가장 큰 선을 기준으로 합니다. 색은 두 양을 구분하기 위한 표시입니다.
        선택한 전이 {view.length}개의 합은 {value(lit)} lm/A입니다.
      </p>
      <details>
        <summary>파장별 계수와 분기 확률 {view.length}개</summary>
        <Grid
          heads={["공기 중 nm", "상태", "확률", "광자 기댓값", "lm/A"]}
          rows={view.map((l) => [
            l.air_nm.toFixed(3),
            "2p" + (10 - l.level),
            pct(l.prob),
            l.count.toFixed(2),
            l.efficacy.toPrecision(3),
          ])}
        />
      </details>
    </div>
  );
}

export function Letters() {
  const [row, change] = useState("4"),
    [number, set] = useState(8);
  const choices = data.labels.filter((c) => c.rows === +row);
  const r = choices.find((i) => i.digit === number)!;
  return (
    <div className={s.plot}>
      <Choice
        name="한 행에 놓인 전자원"
        value={row}
        options={{
          0: "기존 망을 전자원으로 가정",
          3: "가로선 세 줄",
          4: "가로선 네 줄",
          6: "가로선 여섯 줄",
        }}
        onChange={change}
      />
      <div className={b.gallery}>
        {choices.map((c) => (
          <button type="button" key={c.digit} aria-pressed={number === c.digit} onClick={() => set(c.digit)}>
            <Figure name={"emission/labels-" + c.id} alt="" />
            숫자 {c.digit}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["숫자 " + number + "의 획 면적", r.area.toFixed(2), "mm²"],
          ["밝기 기준을 넘긴 획", pct(r.covered)],
          ["모양 일치도", pct(r.match)],
        ]}
      />
      <p>
        한 칸에서 전자 45만 개를 보냈습니다. 3p 들뜸 {r.first3p.toLocaleString("ko-KR")}회가 만드는 광속
        환산값은 {r.flux.toFixed(3)} lm/A입니다. 정면에서 전자원에 가린 부분을 빼면 {r.front.toFixed(3)}, 금속
        획 바로 위만 세면 {r.core.toFixed(3)} ± {r.coreSem.toFixed(3)} lm/A가 남습니다. ±는 표본
        표준오차입니다.
      </p>
      <p className={s.quiet}>
        축척과 표시 범위가 같은 계산 지도입니다. 밝기 기준은 글자별로 다릅니다. 이 배열에서는 가장 낮은 획
        통과율이 {pct(Math.min(...choices.map((c) => c.covered)))}입니다.
      </p>
    </div>
  );
}

export function Current() {
  const [scope, change] = useState("local"),
    [current, set] = useState(10),
    [volts, vary] = useState("24");
  const r = data.residence.find((r) => r.region === scope && r.v === +volts)!;
  const est = planeCorrection(r, current);
  const light = luminance(r.core, current, r.area);
  const min = 1 / luminance(r.core, 1, r.area);
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="전자 방출 위치"
          value={scope}
          options={{ local: "숫자 8 한 칸", array: "전체 열 칸" }}
          onChange={change}
        />
        <Choice
          name="활성 전극 전위"
          value={volts}
          options={choices([20, 21, 22, 24, 27, 30], " V")}
          onChange={vary}
        />
      </div>
      <Range
        name="정면으로 내보낸 전자 전류의 합"
        unit="µA"
        min={1}
        max={1500}
        step={1}
        value={current}
        onChange={set}
      />
      <div className={s.toolbar}>
        {[1, 10, 100, 1000].map((n) => (
          <button key={n} onClick={() => set(n)} aria-pressed={current === n}>
            {n} µA
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["획의 환산 휘도", value(light), "cd/m²"],
          ["1 cd/m²에 해당", value(min), "µA"],
          ["중앙 전위 변화의 크기", value(est.mid), "V"],
        ]}
      />
      <p>
        눈금의 전류는 출발한 전자 수를 뜻합니다. 이 중 {pct(r.return / r.n)}는 윗면에 돌아왔고{" "}
        {pct(r.base / r.n)}는 아랫면까지 갔습니다. 첫 비탄성 충돌이나 경계까지 평균 {r.meanNs.toFixed(2)} ns가
        걸렸습니다. 99%는 {r.p99Ns.toFixed(1)} ns 이내입니다.
      </p>
      <p className={s.status}>
        전하를 {est.area.toFixed(1)} mm²에 고르게 펼친 평판 가정에서, 모든 전자가 틈 한가운데에 머무르면 최대{" "}
        {value(est.upper)} V입니다. 실제 위치와 머문 시간을 쓰면 중앙에서 {value(est.mid)} V입니다.{" "}
        {est.mid >= 0.1
          ? "0.1 V를 넘었습니다. 선형으로 환산한 휘도를 채택하기 전에 공간전하를 다시 계산할 조건입니다."
          : "작은 변화에서도 전자원 바로 앞의 국소 전기장과 양이온의 영향은 남습니다."}
      </p>
      <p className={s.quiet}>
        네 줄 · 12 Torr · 별도 표본 36만 개. 1 cd/m²와 0.1 V는 비교를 위한 눈금입니다. 이 값으로 실물의
        시인성이나 점화 여부를 판정하지 않습니다.
      </p>
    </div>
  );
}

export function Span() {
  const [rows, change] = useState("4"),
    [bias, set] = useState("10");
  const list = data.sheet.filter((v) => v.rows === +rows && v.bias === +bias);
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice name="전자원 형태" value={rows} options={stripOptions} onChange={change} />
        <Choice name="나머지 아홉 전극" value={bias} options={{ 0: "0 V", 10: "10 V" }} onChange={set} />
      </div>
      <Grid
        heads={["같은 총전류", "표본 수", "획 위 lm/A", "출발면 복귀", "모양 일치도"]}
        rows={list.map((a, i) => [
          world[i],
          a.n.toLocaleString("ko-KR"),
          a.core.toFixed(3) + " ± " + a.coreSem.toFixed(3),
          pct(a.return / a.n),
          pct(a.match),
        ])}
      />
      <p>
        두 행 전체에서 전자가 나올 때, 8의 획에 쓰인 빛은 한 칸에만 전자를 보낼 때의{" "}
        <b>{pct(list[2].core / list[0].core)}</b>입니다. 기계적으로 선을 늘렸다는 것만으로 전류가 한 숫자에
        모이지 않습니다.
      </p>
    </div>
  );
}

export function Resolution() {
  const [r, select] = useState("4");
  const selected = data.comparison.filter((c) => c.rows === +r);
  const base = selected[0].core;
  return (
    <div className={s.plot}>
      <Choice
        name="교차 검산할 전자원"
        value={r}
        options={{ 0: "기존 망", 1: "한 줄", 4: "네 줄", 6: "여섯 줄" }}
        onChange={select}
      />
      <Grid
        heads={["가로 격자", "검산 조건", "획 위 lm/A", "첫 행 대비", "모양 일치도"]}
        rows={selected.map((c) => [
          c.h.toFixed(2) + " mm",
          c.flipped ? "좌우 뒤집기" : c.mode ? "등방 산란" : "방향성 산란",
          c.core.toFixed(3) + " ± " + c.coreSem.toFixed(3),
          pct(c.core / base - 1),
          pct(c.match),
        ])}
      />
      <p className={s.quiet}>
        같은 위치에서 같은 방향으로 발사한 입자를 쌍으로 비교한 결과가 아닙니다. 매번 독립 표본 40만 개를
        사용합니다. 세로 깊이 격자는 가로의 절반입니다.
      </p>
    </div>
  );
}

export function Compare() {
  const [pick, change] = useState("4");
  const option = {
    1: "한 줄 · 24 V",
    3: "세 줄 · 24 V",
    4: "네 줄 · 24 V",
    6: "여섯 줄 · 24 V",
    20: "네 줄 · 20 V",
    30: "네 줄 · 30 V",
  } as Record<string, string>;
  const left = pick === "4" ? "1" : "4";
  return (
    <div className={s.plot}>
      <Choice name="오른쪽 또는 아래 장면" value={pick} options={option} onChange={change} />
      <div className={b.images}>
        {[left, pick].map((id) => {
          const rows = +id > 10 ? 4 : +id,
            v = +id > 10 ? +id : 24;
          const result = data.sheet.find((c) => c.rows === rows && c.bias === 10 && c.region === "local")!;
          const r = v === 24 ? result : data.response.find((x) => x.p === 12 && x.v === v)!;
          return (
            <figure key={id}>
              <Figure name={"emitter-" + id} alt={"숫자 8의 가스 발광 분포 " + option[id]} />
              <figcaption>
                {option[id]}
                <br />획 위 {r.core.toFixed(2)} lm/A · 모양 {pct(r.match)}
              </figcaption>
            </figure>
          );
        })}
      </div>
      <p className={s.quiet}>
        왼쪽 또는 위쪽은 네 줄 24 V가 기준입니다. 같은 장면을 고르면 한 줄과 비교합니다. 사진기 설정은
        고정했고, 아래 수치는 같은 조건의 독립 표본에서 구했습니다.
      </p>
    </div>
  );
}
