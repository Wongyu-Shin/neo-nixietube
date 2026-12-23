"use client";
import { useState } from "react";
import { Range, Metrics, Choice } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { F } from "../../memory/model";
import {
  anchored,
  bessel,
  fold,
  estimate,
  percent,
  money,
  encode,
  seat,
  data,
  sample,
  grams,
  sticker,
  mirrorCosts,
  targetGap,
} from "./model";
import s from "../loupe.module.css";

const copper = "#ffb582",
  mint = "#80e7cf",
  ink = "#b6c8dc";
const number = (s: string) => (s.trim() === "" ? NaN : Number(s));
const picks = (p: number[], unit = "") => Object.fromEntries(p.map((v) => [v, v + unit]));

export function PaperRuler() {
  const [at, set] = useState(0);
  const [card, pick] = useState("1");
  const [folded, change] = useState(false);
  const gap = targetGap + at;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>렌즈 받침과 종이 사이</b>
        <span>mm · 옆면</span>
      </div>
      <svg
        viewBox="0 0 490 228"
        className={s.plot}
        role="img"
        aria-label="탁자에서 40 밀리미터 높이의 렌즈 뒤에 종이 표적을 놓는 위치"
      >
        <rect x="14" y="184" width="462" height="4" fill="#795749" />
        <path d="M18 84H465" stroke="#63768b" strokeDasharray="7 6" />
        <g transform="translate(127 84)">
          <path d="M-2.6 -62.5 Q-18 -0 -2.6 62.5 H2.6 Q18 0 2.6 -62.5Z" stroke={mint} fill="#245660" />
          <path d="M-10 64H10V98H32V100H-32V98H-10Z" fill="#74858c" />
        </g>
        <path d="M81 84V184 M74 84H88 M74 184H88 M32 84L57 78 M32 84L57 90" stroke={ink} fill="none" />
        <text x="65" y="140" textAnchor="end">
          40
        </text>
        <g transform={`translate(${137.375 + gap * 2.5} 184)`}>
          <rect x="-1" width="3" y="-175" height="175" fill={ink} />
          <rect x="-5" y="-110" width="6" height="10" fill={copper} />
          <path d="M0 -105H34V0M26 0H42" stroke={copper} fill="none" />
          <text x="44" y="-48" data-color="hot">
            42
          </text>
        </g>
        <path d={`M137.375 89V164M137.375 153h${gap * 2.5}`} stroke={mint} fill="none" strokeDasharray="4 2" />
        <text x={137.375 + gap * 1.25} y="143" textAnchor="middle" data-color="cold">
          {F(gap)}
        </text>
        <text x="127" y="211" textAnchor="middle">
          렌즈
        </text>
        <text x={137.375 + gap * 2.5} y="211" textAnchor="middle">
          종이
        </text>
        <rect x="350" y="53" width="110" height="98" rx="4" fill="#1c2934" />
        <g transform={`translate(405 102) scale(4 ${folded ? -4 : 4})`} fill="#fcfefe">
          <path d="M-10 -4.5H10 M-10 4.5H10" stroke="#7b8c92" strokeWidth=".2" />
          {card === "0" ? (
            <circle r="2" />
          ) : card === "1" ? (
            <>
              <circle cy="-2.4" r="2" />
              <circle cy="2.4" r="2" fill={copper} />
            </>
          ) : card === "2" ? (
            <path d="M-9 -3H9 M-7 0H7 M-5 3H5" stroke="white" strokeWidth=".3" />
          ) : (
            <>
              <path d="M-.7 -3.6H.7V.4H2.55L0 3.5L-2.55 .4H-.7Z" />
              <circle cx="4.2" cy="-2.2" r=".75" />
            </>
          )}
        </g>
        <text x="405" y="39" textAnchor="middle">
          {folded ? "거울 경유" : "정면"}
        </text>
      </svg>
      <Range name="종이 이동" value={at} min={-4} max={4} step={0.25} unit="mm" onChange={set} />
      <div className={s.compact}>
        <Choice
          name="종이 표적"
          value={card}
          options={{ 0: "4 mm 방울", 1: "출발과 도착", 2: "세 줄", 3: "화살표와 점" }}
          onChange={pick}
        />
        <Choice
          name="보는 방향"
          value={folded ? "1" : "0"}
          options={{ 0: "정면", 1: "거울 한 번" }}
          onChange={(v) => change(v === "1")}
        />
      </div>
      <Metrics
        items={[
          ["뒤 꼭짓점부터", F(gap), "mm"],
          ["앞 꼭짓점부터", F(gap + 8.3), "mm"],
          ["보이는 위쪽", !folded ? "표적 위" : "표적 아래"],
        ]}
      />
      <p className={s.note}>
        오른쪽 삽화는 앞뒤 방향을 정할 때 쓰는 표식입니다. 반사할 때 위아래가 바뀝니다. 렌즈 두께가 8.3 mm와 다르면 뒤
        꼭짓점 기준을 쓰세요.
      </p>
    </div>
  );
}

export function Bessel() {
  const [raw, edit] = useState(sample.map(String));
  const values = raw.map(number),
    [D, x1, x2] = values;
  const q = bessel(values);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>초점거리 재기</b>
        <span>베셀법 · mm</span>
      </div>
      <div className={s.money}>
        {["표적에서 스크린까지 D", "첫 번째 위치 x₁", "두 번째 위치 x₂", "각 눈금의 오차 한도 ±"].map((t, i) => (
          <label key={t}>
            {t}
            <input
              aria-label={t}
              type="number"
              min="0"
              max="3000"
              step="any"
              value={raw[i]}
              onChange={(e) => edit(raw.map((z, j) => (i === j ? e.target.value : z)))}
            />
          </label>
        ))}
      </div>
      <div className="picks">
        <button onClick={() => edit(sample.map(String))}>100 mm 예시 복원</button>
      </div>
      {q ? (
        <>
          <svg
            viewBox="0 0 600 278"
            className={s.plot}
            role="img"
            aria-label="좌측의 화살표와 우측의 스크린 사이에서 초점이 맞는 렌즈 두 자리"
          >
            {[x1, x2].map((p, i) => {
              const a = anchored(values, i === 0)!;
              const x = 60 + ((p + 4.15) * 480) / D,
                y = 72 + i * 134;
              const start = Math.min(33, 45 / a.scale),
                end = start * a.scale;
              return (
                <g key={i} transform={`translate(0 ${y})`}>
                  <path d="M36 0H565" stroke="#405061" strokeDasharray="5 6" />
                  <path
                    d={`M60 0V-${start}M55 ${7 - start}L60 -${start}L65 ${7 - start}`}
                    fill="none"
                    strokeWidth="3"
                    stroke={copper}
                  />
                  <path d="M546 -49V51" strokeWidth="3" stroke="#647686" />
                  <ellipse cx={x} rx="7" ry="46" fill="#417682" stroke={mint} />
                  <path
                    d={`M60 -${start}L${x} 0L540 ${end}M60 -${start}H${x}L540 ${end}`}
                    stroke={ink}
                    strokeOpacity=".8"
                    fill="none"
                  />
                  <path
                    d={`M540 0V${end}M535 ${end - 7}L540 ${end}L545 ${end - 7}`}
                    fill="none"
                    strokeWidth="3"
                    stroke={mint}
                  />
                  <text x={Math.min(535, Math.max(74, x))} y="-50" textAnchor="middle">
                    x{i ? "₂" : "₁"} · {F(p, 1)}
                  </text>
                  <text x="300" y="55" textAnchor="middle" data-color="cold">
                    거꾸로 맺힌 상 · {F(a.scale)}배
                  </text>
                </g>
              );
            })}
          </svg>
          <Metrics
            items={[
              ["유효 초점거리", F(q.f), "mm"],
              ["눈금 오차 반영", F(q.lo, 1) + "~" + F(q.hi, 1), "mm"],
              ["얇은 렌즈 가정", F(q.thin), "mm"],
            ]}
          />
          <p className={s.note} aria-live="polite">
            렌즈가 움직인 거리 <b>{F(q.d)} mm</b> · 두 주면 사이 {F(q.gap)} mm · 대칭 위치 오차 {F(q.shift)} mm.{" "}
            {q.consistent
              ? "두 위치의 합이 대칭 렌즈의 예상 범위에 있습니다."
              : "대칭 렌즈의 예상 위치와 차이가 큽니다. 측정 기준점·렌즈 앞뒤 모양과 스크린까지의 거리를 확인하세요."}{" "}
            {q.lo > 100 || q.hi < 100
              ? "100 mm가 계산 범위 밖입니다. 기존 광선 계산을 이 렌즈에 적용하기 전에 제원을 바꿔 재계산하세요."
              : "계산 범위에 설계 기준인 100 mm가 포함됩니다."}
          </p>
        </>
      ) : (
        <p role="status" className={s.note}>
          스크린까지 50~3,000 mm, x₁ &lt; x₂로 입력하세요. 오차를 뺀 뒤에도 두 자리가 서로 다르고 두께 8.3 mm 렌즈가
          사이에 들어가야 합니다. 초점거리가 12 mm 이하로 나오면 이 확대경의 계산 범위를 벗어납니다.
        </p>
      )}
    </div>
  );
}

function Triplet({ title, levels, distances }: { title: string; levels: number[]; distances: number[] }) {
  return (
    <g>
      <text x="11" y="22" fontSize="17">
        {title}
      </text>
      {levels.map((u, i) => {
        const v = encode(u);
        const pos = 77 + (i - 1) * 3 * distances[i === 0 ? 0 : 1];
        return (
          <g key={i}>
            <rect x="13" width="186" y={pos - 5} height="10" fill={`rgb(${v} ${v} ${v})`} />
            <text x="216" y={pos + 5}>
              {["앞", "주상", "속"][i]}
            </text>
            <text x="342" y={pos + 5} textAnchor="end" data-color={i === 1 ? "cold" : "hot"}>
              {percent(u / levels[1])}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function Fold() {
  const [angle, pick] = useState(67),
    [distance, choose] = useState(450),
    [error, rotate] = useState(0),
    [ratio, ext] = useState(100);
  const r = fold(angle, error, ratio);
  const { x, z, desk } = seat(angle, distance),
    a = (angle * Math.PI) / 180;
  const shape = r.site;
  const X = 118 + x * 0.56,
    Y = 365 - z * 0.56;
  const dim = [shape.sep, shape.sep2],
    street = 118 + 65 * 0.56;
  const pass = r.both <= 0.01 && r.kept >= 0.4;
  const slope = angle * 0.5;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>거울로 올려 보는 각도</b>
        <span>
          사이각 {F(angle, 0)}° · 입사각 {F(90 - slope, 1)}°
        </span>
      </div>
      <div className={s.split}>
        <svg
          className={s.plot}
          viewBox="0 0 408 402"
          role="img"
          aria-label="용기와 렌즈, 거울, 필름을 거쳐 눈으로 이어지는 빛의 길"
        >
          <rect x="15" y="365" width="375" height="5" fill="#755a45" />
          <g stroke={ink} fill="#21353b">
            <rect x="78" width="10" y="337" height="10" rx="1" />
            <ellipse cx="116" cy="342.6" rx="2.4" ry="14" />
            <path d="M83 335V313H17" fill="none" />
            <path d="M115 324V288H54" fill="none" />
          </g>
          <text x="15" y="306">
            용기
          </text>
          <text x="52" y="281">
            렌즈
          </text>
          <path d={`M84 342.6H${street} L${X} ${Y}`} stroke={copper} strokeWidth="2" fill="none" />
          <g transform={`translate(${street} 342.6)`}>
            <rect x="-28" width="56" y="0" height="3.2" fill="#acbfcb" transform={`rotate(-${slope})`} />
            <g transform={`rotate(-${angle})`}>
              <rect y="-28" height="56" x="43.4" width="2.8" fill={mint} />
            </g>
            <path d={`M${44.8 * Math.cos(a)} -${44.8 * Math.sin(a)}h105`} stroke={mint} strokeDasharray="4 5" />
            <text x="142" y={-44.8 * Math.sin(a) + 5} data-color="cold">
              편광판
            </text>
          </g>
          <text x={street} y="391" textAnchor="middle">
            거울 · {F(slope, 1)}°
          </text>
          <path d={`M118 ${Y}H${X}V365`} stroke="#8d99a9" opacity=".5" strokeDasharray="4 6" fill="none" />
          <g transform={`translate(${X} ${Y})`} fill="#b9c8db">
            <path d="M-15 0 Q0 -16 15 0 Q0 16 -15 0Z" />
            <circle r="6" fill="#21353b" />
            <text y="-16" textAnchor="middle">
              눈
            </text>
          </g>
          <text x="17" y="56">
            높이
          </text>
          <text x="17" y="80" data-color="hot">
            {F(z, 0)} mm
          </text>
          <text x="17" y="115">
            수평 거리
          </text>
          <text x="17" y="139" data-color="hot">
            {F(x, 0)} mm
          </text>
        </svg>
        <div>
          <Choice
            name="빛이 꺾이는 각"
            value={String(angle)}
            onChange={(v) => pick(+v)}
            options={picks(data.angles, "°")}
          />
          <Choice
            name="렌즈에서 눈까지 꺾인 거리"
            value={String(distance)}
            onChange={(v) => choose(+v)}
            options={picks([350, 450, 550], " mm")}
          />
          <Choice
            name="필름 축 오차"
            value={String(error)}
            onChange={(v) => rotate(+v)}
            options={picks(data.turn, "°")}
          />
          <Choice
            name="필름 소광비"
            value={String(ratio)}
            onChange={(v) => ext(+v)}
            options={picks(data.ratios, " : 1")}
          />
          <div className="picks">
            <button
              onClick={() => {
                pick(67);
                choose(450);
                rotate(0);
                ext(100);
              }}
            >
              33.5° 설계로 복원
            </button>
          </div>
        </div>
      </div>
      <p className={s.note}>
        수평 거리는 렌즈 앞에서, 눈높이는 책상에서 잽니다. 거울 뒤 받침과 상판의 틈은 {F(desk, 1)} mm입니다.{" "}
        {desk < 2
          ? "여유가 2 mm도 되지 않습니다. 거울을 더 낮은 각도로 두거나 받침을 다시 설계하세요."
          : angle !== 67
            ? "다른 각도는 고정대 형상을 바꾸는 조건입니다."
            : "종이 도면과 같은 기울기입니다."}{" "}
        위 거리 선택은 눈 위치만 바꿉니다. 아래 두 줄 묶음은 450 mm에서 비교합니다.
      </p>
      <div className={s.two}>
        <svg
          className={s.plot}
          style={{ background: "#000" }}
          viewBox="0 0 360 139"
          role="img"
          aria-label="편광판 없이 주상과 두 곁상의 상대 밝기"
        >
          <Triplet title="거울만" levels={[r.bare * r.raw, r.raw, r.extra0 * r.raw]} distances={dim} />
        </svg>
        <svg
          className={s.plot}
          style={{ background: "#000" }}
          viewBox="0 0 360 139"
          role="img"
          aria-label="편광판을 끼웠을 때 주상과 두 곁상의 상대 밝기"
        >
          <Triplet title="거울과 편광판" levels={[r.ghost * r.power, r.power, r.extra * r.power]} distances={dim} />
        </svg>
      </div>
      <p className={s.small}>
        선의 간격은 각도로 {F(shape.sep)}′와 {F(shape.sep2)}′입니다. 1′는 1°의 60분의 1입니다. 선의 밝기는 같은 흰 빛에
        대한 투과·반사율에서 만들고 숫자는 각 그림 주상에 대한 비로 적었습니다. 방향은 경로를 구분하기 위해 정한
        순서입니다.
      </p>
      <Metrics
        items={[
          ["주상 평균 잔량", percent(r.power / r.raw)],
          ["최소 잔량", percent(r.kept)],
          ["최악의 두 곁상 합", percent(r.both)],
        ]}
      />
      <p className={s.note} aria-live="polite">
        <b className={pass ? s.good : s.key}>{pass ? "두 설계 목표 충족" : "목표를 벗어남"}</b> · 27개 자리에서 두
        곁상의 합을 주상의 1% 이내로 줄이면서 주상은 원래 밝기의 40% 이상 남기려는 기준입니다. 필름이 없으면 최대{" "}
        {percent(r.both0)}입니다.
      </p>
      <details>
        <summary>필요한 거울과 필름의 크기</summary>
        <Grid
          heads={["영역", "가로 × 세로 · mm"]}
          rows={[
            ["거울 앞면", F(shape.mirrorX) + " × " + F(shape.mirrorY)],
            ["편광판", F(shape.sheetX) + " × " + F(shape.sheetY)],
          ]}
        />
        <p className={s.note}>
          가장 멀리 빗나가는 광선까지 가로와 세로 각각 중심 대칭으로 확보한 길이입니다. 주상과 앞면 곁상의 경로를
          포함하며 프레임으로 가릴 가장자리 여유를 더해야 합니다. 설계 모형은 거울 144 × 94, 필름 100 × 100 mm를
          노출합니다.
        </p>
      </details>
    </div>
  );
}

const extraNames = ["배송비 합계", "인쇄물·고정대 등", "조명·전원 추가비", "전체 한도", "밀봉품·외함 포함 견적"];
const defaults = ["7000", "3000", "5000", "50000", ""];
export function Funds() {
  const [raw, change] = useState(defaults),
    [mirror, move] = useState("1"),
    [film, setFilm] = useState("1"),
    [owns, reuse] = useState("0");
  const price = raw.map(number);
  const b = estimate(
    +mirror,
    film === "1",
    owns === "1",
    price[0],
    price[1],
    price[2],
    price[3],
    raw[4] === "" ? null : price[4],
  );
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>종이 시험과 완제품을 따로 계산하기</b>
        <span>₩</span>
      </div>
      <div className={s.two}>
        <Choice name="렌즈" value={owns} onChange={reuse} options={{ 0: "새로 구매 · 1,100원", 1: "가지고 있음" }} />
        <Choice
          name="거울"
          value={mirror}
          onChange={move}
          options={{ 0: "없음 또는 재사용", 1: "학습용 · 1,600원", 2: "전면 반사 · " + money(mirrorCosts[2]) }}
        />
        <Choice
          name="편광판"
          value={film}
          onChange={setFilm}
          options={{ 0: "없음 또는 재사용", 1: "한 장 · 2,500원" }}
        />
      </div>
      <div className={s.money}>
        {extraNames.map((t, i) => (
          <label key={t}>
            {t} · 원
            <input
              name={"cost" + i}
              aria-label={t}
              type="number"
              min="0"
              step="1"
              max="1000000000"
              value={raw[i]}
              placeholder={i === 4 ? "견적 없음" : ""}
              onChange={(e) => change(raw.map((v, k) => (k === i ? e.target.value : v)))}
            />
          </label>
        ))}
      </div>
      <div className="picks">
        <button
          onClick={() => {
            move("0");
            setFilm("0");
          }}
        >
          정면 관찰만
        </button>
        <button
          onClick={() => {
            move("1");
            setFilm("1");
            reuse("0");
            change(defaults);
          }}
        >
          비용 예시 복원
        </button>
      </div>
      {b ? (
        <>
          <Metrics
            items={[
              ["광학 부품", money(b.parts)],
              ["종이 시험", money(b.trial)],
              ["밀봉품 등 남은 한도", money(Math.max(0, b.free))],
            ]}
          />
          <p className={s.note} aria-live="polite">
            {b.all == null ? (
              <>
                <b className={s.key}>완제품 비용 미정</b> ·{" "}
                {b.free >= 0
                  ? "배송과 조명비까지 감안하면 밀봉품과 외함의 합계가 " + money(b.free) + " 이하여야 합니다."
                  : "견적을 받기 전부터 " + money(-b.free) + " 초과입니다."}{" "}
                비어 있거나 0인 견적은 합산하지 않습니다.
              </>
            ) : (
              <>
                <b className={b.all <= price[3] ? s.good : s.key}>견적 합산 {money(b.all)}</b> ·{" "}
                {b.all <= price[3] ? money(price[3] - b.all) + " 남음" : money(b.all - price[3]) + " 초과"}. 견적에
                금속·밀봉·안전 시험·외함·세금이 모두 들어 있는지 확인하세요.
              </>
            )}
          </p>
          <p className={s.small}>
            4 mm 구 한 개에 들어가는 합금은 약 {F(grams, 4)} g입니다. {money(sticker)}짜리 5 g을 손실 없이 나눌 때 해당
            질량의 몫은 {money(b.allocation)}입니다. 한 병 구매대금이나 분담액을 밀봉 견적에 또 더하지 않습니다.
          </p>
        </>
      ) : (
        <p role="status">견적 칸을 제외한 금액은 모두 입력하세요. 0~10억 원 사이 정수를 쓸 수 있습니다.</p>
      )}
    </div>
  );
}
