"use client";

import Link from "next/link";
import { useState } from "react";
import { Grid } from "../lab/ui";
import { scoreClip } from "./flashes";
import styles from "./pulse.module.css";

export default function ClipReader() {
  const [file, setFile] = useState<File>();
  const [turns, setTurns] = useState("");
  const [result, display] = useState<ReturnType<typeof scoreClip>>();
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  function clear() {
    display(undefined);
    report("");
  }
  async function run() {
    if (!file) return;
    clear();
    setBusy(true);
    try {
      if (file.size > 12 * 1024 * 1024) throw new Error("12 MB 이하의 한 시편 영상 표본을 선택하세요.");
      display(scoreClip(await file.text(), turns));
    } catch (e) {
      report(e instanceof Error ? e.message : "파일을 읽지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="instrument">
      <h3>반전 20회에서 섬광은 몇 번이었나</h3>
      <p>
        <Link href="/lab#photo">실험실의 30초 셀 시험</Link>에서 한 시편의 영상 표본을 CSV로 저장합니다.
        섬광이 보인 시점과 독립적으로 각도 눈금에서 방향이 바뀐 시각을 읽으세요. 파일은 이 브라우저 안에서만
        처리합니다.
      </p>
      <label className={styles.field}>
        영상 표본 · light-samples.csv
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(ev) => {
            clear();
            setFile(ev.target.files?.[0]);
          }}
        />
      </label>
      <label className={styles.field}>
        반전 시각 20개 · 영상 시작부터 지난 초
        <textarea
          value={turns}
          rows={3}
          disabled={busy}
          placeholder="예시 31.24, 32.86, 34.42, …"
          onChange={(ev) => {
            clear();
            setTurns(ev.target.value);
          }}
        />
      </label>
      <button className="btn" type="button" disabled={!file || !turns.trim() || busy} onClick={run}>
        {busy ? "분석 중" : "반전과 섬광 대조하기"}
      </button>
      {error && (
        <p className="call" role="alert">
          {error}
        </p>
      )}
      {result && (
        <>
          <p className="call" role="status">
            <b>{result.hits} / 20회</b> 반전 직후에 신호가 있었습니다.{" "}
            {result.median !== null && <>첫 신호까지 지연 중앙값은 {result.median} ms입니다. </>}
            별도로 반전 구간 밖에서 {result.outside}회 문턱을 넘었습니다.
          </p>
          <details>
            <summary>반전별 지연 보기 · 밝기 문턱 {result.threshold.toFixed(2)}</summary>
            <Grid
              heads={["반전 순서", "첫 신호까지 걸린 시간"]}
              rows={result.delays.map((delay, i) => [i + 1, delay === null ? "관측 안 됨" : delay + " ms"])}
            />
          </details>
        </>
      )}
      <p className="hint">
        시편과 대조군은 각각 분석해 <Link href="/lab#log">관찰 기록</Link>의 기계 섬광 항목에 두 횟수를
        입력합니다. 같은 영상의 시간축을 사용하고 반전 간격은 0.5초보다 길게 둡니다. 포화 또는 0.1초 초과 표본
        공백이 있으면 판정을 멈춥니다. 더 짧은 공백에도 섬광이 빠질 수 있습니다.
      </p>
    </div>
  );
}
