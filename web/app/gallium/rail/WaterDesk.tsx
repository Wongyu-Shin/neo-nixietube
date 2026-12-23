"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Cut } from "./SectionView";
import { homeBill, sag } from "./caliper";
import { f } from "../tilt/Chart";
import s from "../loupe/loupe.module.css";
import ui from "./rail.module.css";
import data from "./water.json";

export function Span() {
  const [length, move] = useState(30),
    [E, adjust] = useState(496);
  const d = sag(length, E);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>물 28 µL · 옆에서 보이지 않는 부분</b>
        <span>끝에서 본 단면</span>
      </div>
      <Cut data={{ ...data.demo, shape: data.shape }} />
      <p className={s.note}>
        접촉각을 108°로 가정했습니다. 관 위의 물 높이는 약 2.27 mm이고 두 관 사이로 아래까지 내려옵니다. 옆에서 사진을
        찍으면 앞쪽 관이 아래를 가립니다. 물 높이는 관의 가장 위부터 잽니다.
      </p>
      <div className={s.two}>
        <Range name="두 받침 사이 거리" value={length} min={20} max={80} step={5} onChange={move} unit="mm" />
        <Range name="튜브의 굽힘 탄성률" value={E} min={275} max={700} onChange={adjust} unit="MPa" />
      </div>
      <Metrics
        items={[
          ["자체 무게로 처짐", f(d.self * 1000), "µm"],
          ["물로 더 처짐", f(d.water * 1000), "µm"],
          ["처짐 합계", f((d.self + d.water) * 1000), "µm"],
        ]}
      />
      <p className={s.note}>
        다른 조건이 같으면 받침을 두 배 벌릴 때 자체 무게에 의한 처짐은 16배, 물에 의한 처짐은 8배가 됩니다. 1,000 µm는
        1 mm입니다.
      </p>
    </div>
  );
}
const labels = ["튜브 공급가", "기본 배송 공급가", "테이프와 스포이드 등", "추가 촬영·받침 도구", "인쇄와 종이"];
const defaults = ["1400", "3000", "3000", "0", "1000"];
export function Bill() {
  const [items, set] = useState(defaults);
  const out = items.every(Boolean) ? homeBill(items.map(Number)) : undefined;
  const num = (v: number) => v.toLocaleString("ko-KR");
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>집에 없는 것만 넣기</b>
        <span>원</span>
      </div>
      <div className={ui.units}>
        {items.map((val, i) => (
          <label key={i}>
            {labels[i]}
            <input
              type="number"
              min={0}
              max={10000000}
              value={val}
              step={1}
              onChange={(e) => set(items.map((n, j) => (j === i ? e.target.value : n)))}
            />
          </label>
        ))}
      </div>
      {out ? (
        <>
          <Metrics
            items={[
              ["튜브와 배송 · 세금 포함", num(out.net), "원"],
              ["예비비 포함 총액", num(out.total), "원"],
              [out.left < 0 ? "5만 원 초과" : "5만 원에서 남음", num(Math.abs(out.left)), "원"],
            ]}
          />
          <p className={s.note}>
            튜브와 배송에만 부가세 10%를 더합니다. 나머지 항목은 배송과 세금을 합한 가격을 쓰세요. 튜브가 있으면 첫 칸에
            0을 넣습니다. 이때 첫 배송비도 뺍니다. 합계에 예비비 15%를 더하고 원 단위로 올립니다.
          </p>
        </>
      ) : (
        <p className={s.key}>각 칸에 0부터 1천만 원까지의 값을 입력하세요.</p>
      )}
      <div className="picks">
        <button type="button" onClick={() => set(defaults)}>
          예산 예시로 되돌리기
        </button>
      </div>
    </div>
  );
}
