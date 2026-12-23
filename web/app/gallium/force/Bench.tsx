"use client";
import { useState, useMemo, useRef } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { options } from "../memory/model";
import { Trace } from "../charts";
import { zero, layers, cellNames, length, inferredQ, gravity, blank, drag, jumpEquivalent, small, z } from "./model";
import { budget, records, report, sampleRows } from "./meter";
import { save } from "./files";
import pairs from "./pairs.json";
import coeff from "./coeff.json";
import v from "../orbit/drum.module.css";
import c from "./force.module.css";

export function Load() {
  const [data, set] = useState(sampleRows),
    [fileError, fail] = useState(""),
    [pick, select] = useState(0);
  const version = useRef(0);
  const items = useMemo(() => {
    try {
      return { out: records(data), error: "" };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "입력을 확인하세요." };
    }
  }, [data]);
  const r = items.out?.[pick] ?? items.out?.[0];
  function update(body: string, message = "") {
    version.current++;
    set(body);
    fail(message);
    select(0);
  }
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>거리 두 곳에서 기록한 힘을 넣기</h3>
      <p className={v.caption}>
        기본값은 계산으로 만든 세 쌍입니다. 아래 표는 현재 입력만 사용합니다. 파일 내용은 이 브라우저에서 처리합니다.
      </p>
      <div className={c.list}>
        <button className="btn" onClick={() => update(sampleRows)}>
          세 예시 복원
        </button>
        <button className="btn" onClick={() => save("force-examples.csv", sampleRows + "\n")}>
          양식 저장
        </button>
      </div>
      <label className={c.list}>
        CSV 불러오기
        <input
          type="file"
          accept=".csv,text/csv"
          style={{ maxWidth: "100%", width: 230, height: 32 }}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const serial = ++version.current;
            e.target.value = "";
            if (file.size > 65536) {
              update("", "64 KiB 이하의 CSV를 사용하세요.");
              return;
            }
            try {
              const value = await file.text();
              if (version.current === serial) update(value);
            } catch {
              if (version.current === serial) update("", "파일을 읽지 못했습니다.");
            }
          }}
        />
      </label>
      <textarea
        className={c.box}
        aria-label="두 거리 측정 기록"
        rows={8}
        wrap="off"
        spellCheck={false}
        value={data}
        onChange={(e) => update(e.target.value)}
      />
      {items.error || fileError ? (
        <p className={v.note} data-bad="true" role="alert">
          {fileError || items.error}
        </p>
      ) : (
        items.out &&
        r && (
          <>
            <Grid
              heads={["시행", "힘 두 곳", "힘과 합", "남는 힘"]}
              rows={items.out.map((a, i) => [
                <button key={i} className="btn" aria-pressed={i === pick} onClick={() => select(i)}>
                  {a.id}
                </button>,
                a.byForce ? "두 부호" : "보류",
                a.signed === null ? "미입력" : a.byCharge ? "두 부호" : "보류",
                small(a.residual) + " mg",
              ])}
            />
            <h3>
              {r.id} · {z(r.far.time)} → {z(r.near.time)}초
            </h3>
            <Metrics
              items={[
                ["한 부호의 한계", z(r.ratio, 4), "배"],
                ["가까운 힘 하한", small(r.a.low), "mg"],
                ["먼 힘 상한", small(r.b.high), "mg"],
              ]}
            />
            <p className={v.note} data-bad={!r.byForce}>
              {z(r.a.low, 4)} − {z(r.ratio, 4)} × {z(r.b.high, 4)} ≈ {small(r.residual, 4)} mg.{" "}
              {r.byForce
                ? "힘 두 개만으로도 한 부호 가설을 배제합니다. 처음에 두 부호의 절댓값을 합치면 적어도 " +
                  z(r.difference) +
                  " pC가 필요합니다."
                : "힘만으로 한 부호 가설을 배제할 수 없습니다."}
            </p>
            <p className={v.caption}>
              가까이에서 읽은 힘을 내려면 유리의 전하 절댓값 합이 적어도 {z(r.floor)} pC여야 합니다. 이 시점의 한 부호
              가설에서는 감지판에 {z(r.maxQ)} pC 이상이 보입니다.
            </p>
            {r.signed !== null && (
              <p className={v.note} data-bad={!r.byCharge}>
                포착 전하의 상한은 {z(r.near.q!)} pC입니다.{" "}
                {r.byCharge
                  ? "작은 쪽 부호의 양도 " + z(r.signed) + " pC 이상입니다."
                  : "힘과 합을 함께 써도 작은 쪽 부호의 양을 0보다 높게 잡을 수 없습니다."}
              </p>
            )}
            <details className={c.verb}>
              <summary>수치 계산에 사용한 경계</summary>
              <Grid
                heads={["항목", "먼 위치", "가까운 위치"]}
                rows={[
                  ["전달 계수 하한", z(r.F.wlo, 6), z(r.N.wlo, 6)],
                  ["J 하한 · mm⁻²", z(r.F.jl, 6), z(r.N.jl, 6)],
                  ["J 상한 · mm⁻²", z(r.F.ju, 6), z(r.N.ju, 6)],
                  ["판 밖 전하 비율 상한", z(100 * r.F.eta, 4) + "%", z(100 * r.N.eta, 4) + "%"],
                  ["힘 보정 계수", z(r.F.correction, 7), z(r.N.correction, 7)],
                ]}
              />
            </details>
            <p className={v.caption}>
              판정은 평행한 두 면과 고립된 전하층을 전제로 합니다. 파일이 통과해도 기울어짐, 물질 이동, 새 전하 유입,
              전위차 변화 여부는 별도 대조 시험이 필요합니다.
            </p>
            <button className="btn" onClick={() => save("force-result.csv", report(items.out!))}>
              시행별 판정 CSV 저장
            </button>
          </>
        )
      )}
    </div>
  );
}

export function Time() {
  const [a, dh] = useState(2),
    [g, dt] = useState(3),
    [e, de] = useState(0.15),
    [f, error] = useState(0.03),
    [b, bg] = useState(0.0001),
    [m, delay] = useState(0.8);
  const [speed, slide] = useState(0.1);
  const tau = budget(2, 50, 150, a, g, e, 0.3264, f, b, m);
  const fresh = 1.91953;
  const limit = tau.life(fresh);
  const times = Array.from({ length: 61 }, (_, i) => i * 0.05);
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>정지할 때까지 기다릴 시간</h3>
      <p className={v.caption}>
        1 mm 띠가 100 µm 유리 안쪽에 있고 안쪽 기체는 6 mm입니다. 가까운 거리 50 µm와 먼 거리 150 µm를 씁니다. 처음처럼
        전하가 보존되면 힘은 1.91953 mg과 0.32640 mg입니다.
      </p>
      <div className={c.controls}>
        <Range name="간격 오차" value={a} min={0} max={15} onChange={dh} unit=" µm" />
        <Range name="유리 두께 오차" value={g} min={0} max={15} onChange={dt} unit=" µm" />
        <Range name="상대유전율 오차" value={e} min={0} max={1} step={0.05} onChange={de} />
        <Range
          name="각 힘 차이의 오차"
          value={f}
          min={0}
          max={0.3}
          step={0.005}
          onChange={error}
          format={(x) => z(x, 3) + " mg"}
        />
        <Choice
          name="접촉 전 전기력 상한"
          value={String(b)}
          options={{ "0": "0 mg", "0.0001": "0.0001 mg", "0.001": "0.001 mg", "0.01": "0.01 mg", "0.1": "0.1 mg" }}
          onChange={(x) => bg(+x)}
        />
        <Range
          name="두 측정 사이 시간"
          value={m}
          min={0.05}
          max={3}
          step={0.05}
          onChange={delay}
          format={(x) => z(x) + " s"}
        />
      </div>
      <Metrics
        items={[
          ["한 부호의 한계", z(tau.ratio, 3), "배"],
          ["필요한 가까운 판독값", z(tau.required, 3), "mg"],
          ["전하 시정수 하한", Number.isFinite(limit) ? small(limit, 2) : "불가", Number.isFinite(limit) ? "s" : ""],
        ]}
      />
      <Trace
        label="시간이 흐를 때 가까운 거리에서 예상되는 힘 · mg"
        x={times}
        series={[
          { name: "시정수 2초", values: times.map((x) => fresh * Math.exp(-x)) },
          { name: "시정수 6초", values: times.map((x) => fresh * Math.exp(-x / 3)) },
          { name: "판정 하한", values: times.map(() => tau.required) },
        ]}
        unit="s"
        marker={Math.round(m / 0.05)}
        cursor={(i) => delay(Math.max(0.05, times[i]))}
      />
      <p className={v.note} data-bad={!Number.isFinite(limit)}>
        {Number.isFinite(limit)
          ? "전하가 처음의 약 37%까지 줄어드는 데 " + z(limit) + "초보다 더 걸려야 합니다."
          : "전하를 전부 보존해도 이 오차로는 힘 두 개를 구별할 수 없습니다."}{" "}
        시간에 따라 같은 비율로 줄어드는 전하와 간섭이 없는 중심 판독값을 가정합니다.
      </p>
      <Range
        name="멈추기 전 접근 속도"
        min={0.01}
        max={0.5}
        step={0.01}
        value={speed}
        onChange={slide}
        format={(x) => z(x) + " mm/s"}
      />
      <Metrics
        items={[
          ["150 µm 공기 저항", z(drag(0.15, speed)), "mg"],
          ["50 µm 공기 저항", z(drag(0.05, speed)), "mg"],
          ["같은 속도에서의 차이", "27", "배"],
        ]}
      />
      <p className={v.caption}>
        반경 8 mm에서 공기가 곧바로 빠진다는 계산입니다. 바깥 고정판까지 공기가 갇히면 더 커질 수 있습니다. 멈춘 뒤의
        잔류 진동은 빈 장치의 시간 기록으로 따로 잡습니다.
      </p>
    </div>
  );
}

export function Bias() {
  const [cell, layer] = useState(0),
    [h, gap] = useState(50),
    [q, charge] = useState(20),
    [u, volts] = useState(5),
    [d, error] = useState(0.01);
  const l = layers[cell],
    ell = length(h / 1000, l);
  const span = (q * u) / (gravity * 1000 * ell);
  const background = blank(h / 1000, l, u);
  const limit = inferredQ(d, -d, u, ell);
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>같은 판에 생긴 힘의 좌우 차이</h3>
      <Choice
        name="전압 보조 측정 단면"
        value={String(cell)}
        options={options(cellNames)}
        onChange={(x) => layer(+x)}
      />
      <div className={c.controls}>
        <Range name="측정할 거리" value={h} min={25} max={250} step={5} onChange={gap} unit=" µm" />
        <Range name="가정한 포착 전하" value={q} min={-100} max={100} onChange={charge} unit=" pC" />
        <Range name="보조 전압 크기" value={u} min={1} max={5} onChange={volts} unit=" V" />
        <Range
          name="각 차이의 최대 오차"
          value={d}
          min={0.001}
          max={0.05}
          step={0.001}
          onChange={error}
          format={(x) => z(x, 3) + " mg"}
        />
      </div>
      <Metrics
        items={[
          ["전압만의 힘", small(background, 4), "mg"],
          ["＋와 −의 힘 차이", small(2 * span, 4), "mg"],
          ["전하 오차", small(limit, 2), "pC"],
        ]}
      />
      <p className={v.caption}>
        전압을 뒤집을 때 순전하가 만드는 힘의 변화는 전극 사이의 전기적 거리 L = {z(ell, 4)} mm에 반비례합니다. 전압
        자체의 힘은 양쪽에서 같습니다. 유효 면적은 반경 8 mm의 원판입니다.
      </p>
      <p className={v.note} data-bad={Math.abs(q) <= limit}>
        {Math.abs(q) <= limit
          ? "이 오차에서는 전하 부호를 놓칠 수 있습니다."
          : "입력한 오차 한도에서는 두 힘의 순서가 보존됩니다."}{" "}
        판의 크기 오차와 전압 오차는 이 예에서 0으로 뒀습니다.
      </p>
    </div>
  );
}

export function Pair() {
  const [cell, select] = useState(2),
    [r, distance] = useState(0.4);
  const list = pairs.filter((z) => z.cell === cell && z.gap === 50 && z.r <= 2.0001);
  const xx = list.map((v) => v.r);
  const val = (h: number) => pairs.filter((z) => z.cell === cell && z.gap === h && z.r <= 2.0001).map((d) => d.overlap);
  const left = val(50),
    right = val(150);
  const index = xx.reduce((j, d, i) => (Math.abs(d - r) < Math.abs(xx[j] - r) ? i : j), 0);
  const ratio =
    coeff.find((z) => z.cell === cell && z.gap === 50)!.j / coeff.find((z) => z.cell === cell && z.gap === 150)!.j;
  return (
    <div className={v.lab + " " + c.panel}>
      <Choice
        name="겹침을 비교할 단면"
        value={String(cell)}
        options={options(cellNames)}
        onChange={(x) => select(+x)}
      />
      <Trace
        x={xx}
        label="두 점에 의한 유도 전하의 겹침 비율"
        unit="mm"
        marker={index}
        cursor={(i) => distance(xx[i])}
        series={[
          { name: "가까운 50 µm", values: left },
          { name: "먼 150 µm", values: right },
        ]}
      />
      <Range
        name="두 전하 사이 거리"
        value={index}
        min={0}
        max={xx.length - 1}
        format={(i) => z(xx[i], 3) + " mm"}
        onChange={(i) => distance(xx[i])}
      />
      <Metrics
        items={[
          ["점 하나의 힘 비율", z(ratio, 3)],
          ["같은 부호 두 점", z((ratio * (1 + left[index])) / (1 + right[index]), 3)],
          ["반대 부호 두 점", index ? z((ratio * (1 - left[index])) / (1 - right[index]), 3) : "힘 0"],
        ]}
      />
      <p className={v.caption}>
        크기가 같은 두 점을 가정한 무한 평면 결과입니다. 가까운 판의 힘을 먼 판의 힘으로 나눴습니다. 같은 자리에 부호만
        반대인 두 점을 놓으면 둘 다 0이어서 비율이 없습니다.
      </p>
    </div>
  );
}
export function Jump() {
  const [p, choose] = useState(1);
  const a = jumpEquivalent(p, layers[0]),
    b = jumpEquivalent(p, layers[2]);
  return (
    <div className={v.lab + " " + c.panel}>
      <Range
        name="표면 전위차의 주기"
        value={p}
        min={0.1}
        max={3}
        step={0.05}
        onChange={choose}
        format={(n) => z(n) + " mm"}
      />
      <Metrics
        items={[
          ["앞면 · 1 V당", small(a, 4), "µC/m²"],
          ["밀봉창 · 1 V당", small(b, 4), "µC/m²"],
          ["밀봉창의 균일 전하 전달", z(100 * zero(0.05, layers[2]), 2), "%"],
        ]}
      />
      <p className={v.caption}>
        위 두 값은 전하가 없는 쌍극자 층이 같은 전기장을 만드는 등가 전하 밀도입니다. 1 V는 비교 단위입니다. 이 합금과
        유리의 실제 전위차는 아직 정해지지 않았습니다.
      </p>
    </div>
  );
}
