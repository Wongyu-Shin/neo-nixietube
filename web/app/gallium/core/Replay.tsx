"use client";
import { useRef, useState, useMemo } from "react";
import { base, Grid } from "../../lab/ui";
import { f } from "../tilt/Chart";
import { convert, timing } from "./capture";
import { template } from "./charge";
import s from "../loupe/loupe.module.css";
import css from "./slate.module.css";
const fields = {
  mid: "중간 시각 (ms)",
  end: "도착 시각 (ms)",
  cf: "C 피드백 용량 (pF)",
  r: "C 피드백 저항 (GΩ)",
  cfR: "R 피드백 용량 (pF)",
  rR: "R 피드백 저항 (GΩ)",
  maxGap: "허용할 표본 간격 (ms)",
};
const init = { ...timing, cfR: 47, rR: 1 };
type Field = keyof typeof init;
export function Replay({ apply }: { apply: (s: string) => void }) {
  const [p, set] = useState(init),
    [file, keep] = useState({ name: "", raw: "", issue: "" }),
    id = useRef(0);
  const loaded = useMemo(() => {
    if (!file.raw) return null;
    try {
      return { data: convert(file.raw, p, { cf: p.cfR, r: p.rR }) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [file, p]);
  async function load(name: string, source: () => Promise<string>) {
    const seq = ++id.current;
    keep({ name, raw: "", issue: "" });
    try {
      const raw = await source();
      if (!raw.trim()) throw Error("기록이 비어 있습니다.");
      if (id.current === seq) keep({ name, raw, issue: "" });
    } catch (e) {
      if (id.current === seq) keep({ name, raw: "", issue: (e as Error).message });
    }
  }
  const data = loaded?.data,
    issue = file.issue || loaded?.error;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>실제 출력 부호로 적은 원시 전압</b>
        <span>파일은 서버로 보내지 않습니다</span>
      </div>
      <div className="picks">
        {(["pair", "uniform"] as const).map((k, i) => (
          <button
            key={k}
            onClick={() => {
              set(init);
              void load("모의 전압 · " + (i ? "고른 전하" : "두 부호"), async () => {
                const res = await fetch(base + "/lab/metal-core-raw-" + k + ".csv");
                if (!res.ok) throw Error("예시를 불러올 수 없습니다.");
                return res.text();
              });
            }}
          >
            {i ? "고른 전하 기록" : "두 부호 기록"}
          </button>
        ))}
      </div>
      <label>
        전압 CSV · 최대 1 MiB
        <input
          type="file"
          accept="text/csv,.csv"
          onChange={(e) => {
            const a = e.target.files?.[0];
            e.target.value = "";
            if (a)
              void load(a.name, async () => {
                if (a.size > 1024 * 1024) throw Error("1 MiB 이하로 잘라 주세요.");
                return a.text();
              });
          }}
        />
      </label>
      {file.name && (
        <p className={s.note} style={{ overflowWrap: "anywhere" }}>
          {file.name}
        </p>
      )}
      <div className={s.two}>
        {(Object.entries(fields) as [Field, string][]).map(([key, name]) => (
          <label key={key}>
            {name}
            <input
              type="number"
              min="0"
              step="any"
              value={Number.isFinite(p[key]) ? p[key] : ""}
              onChange={(e) => set({ ...p, [key]: e.target.valueAsNumber })}
            />
          </label>
        ))}
      </div>
      {issue ? (
        <p role="alert" className={css.result} data-alert="true">
          {issue}
        </p>
      ) : data ? (
        <div aria-live="polite">
          <Grid
            heads={["채널", "기준 전압", "정지 중 최대 편차", "가장 긴 간격"]}
            rows={[data.a, data.b].map((v, i) => [
              i ? "R" : "C",
              f(v.reference * 1e3, 4) + " mV",
              f(v.peak * 1e6, 1) + " µV",
              f(v.maxGap, 3) + " ms",
            ])}
          />
          <Grid
            heads={["방울 중심", "C 판독", "R 판독"]}
            rows={[
              [7, data.a.mid, data.b.mid],
              [30, data.a.end, data.b.end],
            ].map(([x, a, b]) => [x + " mm", f(a, 4) + " pC", f(b, 4) + " pC"])}
          />
          <div className="actions">
            <button
              className="btn"
              onClick={() => {
                apply(template(data.reading));
                document.getElementById("read")?.scrollIntoView();
              }}
            >
              이 값으로 판독표 채우기
            </button>
            <a
              className="btn"
              download="core-reading.csv"
              href={"data:text/csv;charset=utf-8," + encodeURIComponent(template(data.reading))}
            >
              판독표 받기
            </a>
          </div>
        </div>
      ) : (
        <p className={s.note}>모의 기록을 선택하거나 전압 CSV를 열어 주세요.</p>
      )}
      <p className={s.note}>
        기준 전압, 판독값과 표본 간격을 직접 확인한 뒤 표를 옮기세요. 아래에 옮긴 표는 이곳에서 값을 바꿔도
        유지됩니다. 시험 설정에 맞게 판독 오차도 조정하세요.
      </p>
    </div>
  );
}
