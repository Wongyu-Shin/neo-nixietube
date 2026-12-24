"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { base, Download, Grid } from "../../lab/ui";
import { saveText } from "../../study/Controls";
import { catalogue, total, filterTable, take, readTable, type Table } from "./ledger";
import s from "./shell.module.css";

type Load = { key: string; value: Table } | { key: string; error: string };
const pageSize = 10;
const fmt = (v: string) => {
  if (v === "") return "—";
  const x = Number(v);
  if (!Number.isFinite(x) || v.length < 11) return v;
  if (Math.abs(x) < 0.001 && x !== 0) return x.toExponential(4);
  return String(Number(x.toPrecision(7)));
};
export default function DataBrowser() {
  const [key, select] = useState(catalogue[0].key),
    [query, edit] = useState(catalogue[0].query),
    [source, load] = useState<Load | null>(null),
    [at, index] = useState(0),
    [raw, all] = useState(false),
    [tick, reload] = useState(0);
  const sample = catalogue.find((e) => e.key === key)!;
  const file = "metal-shell-" + sample.key + ".csv";
  useEffect(() => {
    const ac = new AbortController();
    fetch(base + "/lab/" + file, { signal: ac.signal })
      .then(async (res) => {
        if (!res.ok) throw Error("파일을 읽을 수 없습니다.");
        const value = readTable(sample, await res.text());
        if (!ac.signal.aborted) load({ key, value });
      })
      .catch((e) => {
        if (!ac.signal.aborted)
          load({ key, error: e instanceof Error ? e.message : "통신 상태를 확인하세요." });
      });
    return () => ac.abort();
  }, [key, sample, file, tick]);
  const data = source?.key === key && "value" in source ? source.value : null;
  const options = useMemo(() => {
    try {
      return { ids: data ? filterTable(data, query) : [], note: "" };
    } catch (e) {
      return { ids: [] as number[], note: e instanceof Error ? e.message : "열 이름을 다시 확인하세요." };
    }
  }, [query, data]);
  const { ids, note } = options;
  const cols = data && raw ? data.columns : sample.fields;
  const searched = ids.slice(at, at + pageSize);
  function change(q: string) {
    edit(q);
    index(0);
  }
  function open(k: string) {
    select(k);
    change(catalogue.find((t) => t.key === k)!.query);
    all(false);
  }
  return (
    <div data-shell="data" className={s.card}>
      <div className={s.top}>
        <span>계산 자료　{catalogue.length}개</span>
        <span>{total.toLocaleString("en-US")}행</span>
      </div>
      <div className={s.panel}>
        <label>
          원자료 선택
          <select aria-label="원자료 선택" value={key} onChange={(e) => open(e.target.value)}>
            {catalogue.map((t) => (
              <option key={t.key} value={t.key}>
                {t.title} · {t.count}행
              </option>
            ))}
          </select>
        </label>
        <p className={s.tip}>
          {file}　·　{sample.size}열　·　
          <Link href={"/gallium/shell" + (sample.link ? "/" + sample.link : "")}>해설 보기</Link>
        </p>
        <p>{sample.notes}</p>
        <label>
          행 조건
          <input
            type="text"
            value={query}
            maxLength={350}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => change(e.target.value)}
            placeholder="비워 두면 모든 행을 봅니다."
          />
        </label>
        <p className={s.tip}>
          열 이름 뒤에 =, &gt;, &lt;, &gt;=, &lt;=와 값을 쓰세요. 조건 여러 개는 띄어 씁니다. 빈칸은 숫자
          비교에서 빠집니다.
        </p>
        <div className={s.row}>
          <button onClick={() => change("")}>조건 지우기</button>
          {sample.query && <button onClick={() => change(sample.query)}>예시 조건</button>}
          <button aria-pressed={raw} onClick={() => all(!raw)}>
            {raw ? "주요 열만" : "모든 열과 원래 자릿수"}
          </button>
        </div>
        {!source || source.key !== key ? (
          <p role="status">파일을 읽고 있습니다.</p>
        ) : "error" in source ? (
          <div role="alert">
            {source.error}
            <div className={s.row}>
              <button onClick={() => reload(tick + 1)}>다시 읽기</button>
            </div>
          </div>
        ) : null}
        {data && (
          <>
            <details>
              <summary>사용할 수 있는 열 {data.columns.length}개</summary>
              <div className={s.row}>
                {data.columns.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => change((query ? query.trim() + " " : "") + k + "=")}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <p className={s.tip}>누른 열 이름 뒤에 원하는 값을 덧붙입니다.</p>
            </details>
            {note ? (
              <p role="alert">{note}</p>
            ) : (
              <>
                <p className={s.head} role="status">
                  {ids.length} / {sample.count}행{" "}
                  {ids.length > 0 && (
                    <small>
                      {at + 1} ~ {at + searched.length}번째
                    </small>
                  )}
                </p>
                {ids.length > 0 && (
                  <>
                    <Grid
                      heads={["행", ...cols]}
                      rows={searched.map((i) => [
                        i + 1,
                        ...cols.map((k) => {
                          const v = data.rows[i][data.columns.indexOf(k)];
                          return raw ? v || "—" : fmt(v);
                        }),
                      ])}
                    />
                    <div className={s.row}>
                      <button disabled={!at} onClick={() => index(0)}>
                        처음
                      </button>
                      <button disabled={!at} onClick={() => index(at - pageSize)}>
                        앞 10개
                      </button>
                      <button disabled={at + pageSize >= ids.length} onClick={() => index(at + pageSize)}>
                        다음 10개
                      </button>
                      <button
                        onClick={() => index(pageSize * Math.floor((ids.length - 1) / pageSize))}
                        disabled={at + pageSize >= ids.length}
                      >
                        끝
                      </button>
                    </div>
                    <p className={s.tip}>
                      행 번호는 제목을 빼고 1부터 셉니다. 화면에서 줄인 숫자도 파일에는 원래 자릿수로
                      저장합니다.
                    </p>
                  </>
                )}
              </>
            )}
          </>
        )}
        <div className="actions">
          <Download file={file}>원본 CSV</Download>
          {data && ids.length > 0 && (
            <button
              className="btn"
              onClick={() => saveText("shell-" + key + "-selection.csv", take(data, ids))}
            >
              조건에 맞는 행 저장
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
