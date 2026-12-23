import Link from "next/link";
import { Download, Figure, Grid, Paper, Section } from "../../../lab/ui";
import { Contrast, Spectrum, Filters } from "./Light";
import s from "../../../study/study.module.css";
import { exposure, baseline } from "./model";
import { fmt } from "../model";
import { default as hood } from "../../comb-hood.json";
export const metadata = { title: "종이 차광판과 색 필터로 네온 읽기" };
const toc = [
  ["ambient", "글씨가 묻히는 이유"],
  ["compare", "실내광 비교기"],
  ["lines", "무엇을 통과시킬까"],
  ["shade", "종이로 빛 가리기"],
  ["audit", "계산과 자료"],
];

export default function Page() {
  const x = exposure(baseline),
    clear = exposure({ ...baseline, code: "open" });
  return (
    <Paper
      index="01 E.3   /   AMBIENT CONTRAST"
      title="반사된 빛은 두 번 지나갑니다"
      summary="숫자 자체의 밝기는 같아도 방이 밝아지면 글씨가 흐려집니다. 무대 조명용 필터와 종이 차광판으로 읽을 수 있는 범위를 계산합니다."
      sections={toc}
    >
      <Section id="ambient" n="01 / 05" title="꺼진 숫자가 밝으면 켠 숫자를 놓칩니다">
        <figure className={s.heroPic}>
          <Figure name="comb-night" alt="어두운 방에서 윗줄 숫자 3이 빛나고 나머지 금속 숫자는 희미하게 비치는 모습" />
          <figcaption>
            숫자 3에서 계산한 빛을 유리창과 받침대가 있는 장면에 놓았습니다. 주변의 밝은 사물이 앞면에 비치면 그만큼
            대비가 낮아집니다.
          </figcaption>
        </figure>
        <p>
          숫자가 꺼졌을 때 보이는 빛은 금속과 유리에 반사된 실내광입니다. 켜진 숫자에서는 이 빛에 네온의 주황빛이
          더해집니다. 켰을 때의 휘도를 껐을 때의 휘도로 나눈 값을 대비라고 하겠습니다. 3 대 1이면 켠 획이 같은 위치의
          꺼진 획보다 세 배 밝습니다.
        </p>
        <div className={s.plot}>
          <svg
            viewBox="0 0 550 265"
            role="img"
            aria-label="금속에서 반사된 빛은 색 필터를 왕복하고 네온빛은 한 번 지나가며 앞면 반사는 필터를 거치지 않음"
          >
            <defs>
              {["#b3d9ed", "#ff9857", "#f4ce90"].map((c, i) => (
                <marker key={i} id={"t" + i} refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M0 0L8 4 0 8Z" fill={c} />
                </marker>
              ))}
            </defs>
            <rect x="302" y="24" width="19" height="212" fill="#804426" stroke="#de8750" />
            <rect x="466" y="51" width="24" height="166" rx="2" fill="#6f7d8c" />
            <text x="311" y="256" fontSize="15" textAnchor="middle">
              필터와 창
            </text>
            <text x="478" y="239" fontSize="15" textAnchor="middle">
              금속판
            </text>
            <path d="M76 27L466 89 75 151" stroke="#b3d9ed" fill="none" strokeWidth="2.8" markerEnd="url(#t0)" />
            <path d="M302 63L76 103" stroke="#f4ce90" fill="none" strokeWidth="2" markerEnd="url(#t2)" />
            <circle cx="449" cy="183" r="8" fill="#ff9857" />
            <path d="M449 183H72" stroke="#ff9857" strokeWidth="3.1" markerEnd="url(#t1)" />
            <g fontSize="16">
              <text x="20" y="23">
                실내광
              </text>
              <text x="20" y="85">
                앞면 반사
              </text>
              <text x="20" y="133">
                금속 반사
              </text>
              <text x="20" y="211" data-emphasis="">
                네온 직접광
              </text>
              <text x="433" y="206" textAnchor="end" data-emphasis="">
                한 번
              </text>
              <text x="412" y="68">
                두 번
              </text>
            </g>
          </svg>
        </div>
        <p>
          필터가 특정 파장의 빛을 70% 통과시키면 그 파장의 네온빛은 70%, 내부에서 반사된 실내광은 0.7 × 0.7 = 49%
          남습니다. 가장 바깥 면에 바로 비친 빛은 그대로입니다. 앞면이 눈부실 때는 먼저 각도를 바꿔 밝은 창의 상을
          피하세요.{" "}
          <a href="https://www.ncbi.nlm.nih.gov/books/NBK216491/?report=printable">
            미국 국립연구위원회의 표시장치 광학 설명
          </a>
        </p>
      </Section>
      <Section id="compare" n="02 / 05" title="책상 위의 조건을 넣어 봅니다">
        <p>
          처음에는 숫자 6, 조도 25 lx, 표준 주광 D65입니다. 조도는 표시판에 들어오는 빛의 양입니다. 유리와 전도막의 합산
          투과율 75%, 앞면 유효 반사율 4%, 금속 유효 반사율 30%를 가정했습니다. 이 값은 부품 선정용 가정입니다.
        </p>
        <Contrast />
        <p>
          처음 조건에서 맨창 대비는 {fmt(clear.ratio)} 대 1, LEE 158을 적용하면 {fmt(x.ratio)} 대 1입니다. 대비 3 대 1은
          선택지를 비교할 임시 기준입니다. 3 대 1을 넘더라도 절대 휘도가 낮으면 읽기 어려워집니다. 최종 판정에{" "}
          <Link href="/planar/comb/bench#paper">사람이 읽은 결과</Link>를 포함합니다.
        </p>
      </Section>
      <Section id="lines" n="03 / 05" title="네온빛에서 중요한 파장만 남기면">
        <p>
          네온 원자는 연속적인 무지개 전체에 같은 세기로 빛을 내지 않습니다. 각 원자가 에너지를 잃으면서 내는 빛은 몇몇
          특정 파장에 모입니다. 사람이 주황색과 짙은 빨강에 느끼는 밝기도 다릅니다. 이 두 효과를 함께 넣고 필터를
          비교합니다.
        </p>
        <Spectrum />
        <Filters />
        <p>
          제조사의 400~700 nm 투과율을 사용했습니다. 필터에 따라 네온빛 자체도 절반 가까이 줄어듭니다. 표준 주광에서
          왕복 반사를 많이 막는 135번과 네온을 더 많이 통과시키는 105번 사이에는 앞면의 반사가 최종 선택을 바꾸는 구간이
          있습니다.
        </p>
        <p>
          <a href="https://yegrinmall.com/product/list.html?cate_no=184">예그린의 LEE 105 Orange</a> 표시가는
          199,100원입니다. 창 하나만 쓰려고 그 판매 단위를 구입하면 가정용 기준 예산을 초과합니다. 조명 업체의 자투리를
          제공받거나 작은 견본을 살 수 있을 때만 같은 번호인지 확인하고 비교하세요. 문구용 주황 필름의 성능은 색만으로
          알 수 없습니다.
        </p>
        <div className={s.rel}>
          <Download file="p10-comb-filter.csv">필터와 광원 240조합</Download>
          <Download file="p10-comb-lines.csv">열 숫자의 파장별 비율</Download>
        </div>
      </Section>
      <Section id="shade" n="04 / 05" title="종이 한 장으로 줄일 수 있는 빛">
        <p>
          폭 60 mm, 높이 44 mm인 검은 사각 통을 숫자 앞에 둡니다. 벽에서 반사되는 빛을 없다고 놓으면, 각 획에서 개구부를
          통해 보이는 천장의 범위가 좁아진 만큼 실내광이 줄어듭니다. 조명이 위쪽에서 한 방향으로 들어오는 경우에는 특정
          높이에서 완전히 가려집니다.
        </p>
        <Grid
          heads={["깊이", "획에 도달하는 확산광", "모든 획이 보이는 범위"]}
          rows={[14, 24, 36].map((d) => {
            const a = hood.rows.filter((r) => r.depth === d);
            return [
              d + " mm",
              fmt(Math.min(...a.map((r) => r.sky)) * 100, 1) +
                "~" +
                fmt(Math.max(...a.map((r) => r.sky)) * 100, 1) +
                "%",
              "±" + fmt(a[0].angle, 1) + "°",
            ];
          })}
        />
        <p>
          아래 도면을 한 장 출력해 접고, 다른 한 장은 비교용으로 남겨 둡니다. 24 mm 통은 정면 위로 60°에서 오는 방향광을
          모든 숫자에서 가립니다. 실제 방에서는 벽과 책상에 반사된 빛도 남습니다. 전면 유리나 외장이 있는 물체라면 통의
          깊이에 발광면이 안으로 들어간 거리도 반영하세요.
        </p>
        <div className={s.rel}>
          <Download file="p10-comb-hood.pdf">A4 종이 차광판 세 종류</Download>
          <Download file="p10-comb-hood.csv">깊이·숫자·광원 각도 720개</Download>
        </div>
        <p>
          같은 자리에서 비어 있는 상태와 차광판을 놓은 상태를 번갈아 봅니다. 카메라를 쓴다면 초점·노출·화이트밸런스를
          고정하세요. 종이 시험은 어떤 각도에서 획이 가려지는지 확인하는 데 씁니다. 실제 열원 주변에 종이를 두지 마세요.
        </p>
      </Section>
      <Section id="audit" n="05 / 05" title="빛을 더하고 나눈 방법">
        <details open>
          <summary>한 번 통과와 왕복을 따로 합산합니다</summary>
          <p>
            전자 충돌마다 3p의 열 가지 준위가 만들어질 확률을 구합니다.{" "}
            <Link href="/planar/electrons#collisions">원자 전이 자료</Link>로 각 준위가 낼 수 있는 빛의 파장, 분기 확률,
            광자 에너지, 눈의 밝기 감도를 곱합니다. 숫자 획에 도착하는 방향의 합을 1로 맞춘 뒤 각 선에 필터 투과율 T를
            한 번씩 곱해 더합니다.
          </p>
          <p>
            실내광은 광원의 파장별 세기와 밝기 감도에 T²을 곱해 합합니다. 투과율의 가중평균을 먼저 구해서 제곱하면 서로
            다른 파장이 섞여 오차가 생깁니다. 필터 자료는 5 nm 간격을 선형 보간했습니다. 범위 밖은 끝값을 썼습니다. 그
            구간에 포함된 몫은 이 조합에서 네온 휘도 0.09% 미만, 실내광 0.05% 미만입니다.
          </p>
        </details>
        <details>
          <summary>반사율과 차광판 계산식</summary>
          <p>
            조도 E를 π로 나눈 뒤 앞면 반사율을 곱합니다. 내부 반사에는 금속의 유효 반사율, 유리 투과율의 제곱, 필터 왕복
            비율, 차광판을 지난 조도 비율을 차례로 곱합니다. 이 두 휘도를 합한 값이 꺼졌을 때 보이는 휘도입니다. 실제
            거울 반사와 광택면의 방향성은 이 식으로 하나의 반사율에 담기 어렵습니다. 조명과 자리마다 소등 휘도를 따로
            재서 갱신해야 합니다.
          </p>
          <p>
            균일한 반구에서 오는 확산광을 가정합니다. 광선 기울기 u와 v는 가로·세로 이동을 깊이로 나눈 값입니다. 각
            획에서 보이는 직사각형 개구부에 걸쳐 1 / [π (1 + u² + v²)²]을 적분했습니다. 방향광은 각 점에서 광원으로 그은
            선이 입구를 지나는지 확인했습니다. 입력 비중은 차광판이 없을 때 이미 표면에 도달한 조도를 기준으로 합니다.
            앞면 반사는 고정해 두었습니다.
          </p>
        </details>
        <p>
          광원은 <a href="https://www.cie.co.at/datatable/cie-standard-illuminant-d65">CIE D65</a>와{" "}
          <a href="https://cie.co.at/datatable/relative-spectral-power-distributions-illuminants-representing-typical-led-lamps">
            대표 LED 스펙트럼
          </a>
          입니다. 비교할 때 같은 조도를 유지했습니다.{" "}
          <a href="https://www.nist.gov/publications/diffuse-reflectance-and-ambient-contrast-measurement-methods-flat-panel-displays">
            NIST의 확산 반사와 조명하 대비 측정법
          </a>
          은 실측 휘도에서 조도별 대비를 추정하는 근거입니다.
        </p>
        <p>
          제조사 투과율은 <a href="https://leefilters.com/colour/019-fire/">019</a>,{" "}
          <a href="https://leefilters.com/colour/104-deep-amber/">104</a>,{" "}
          <a href="https://leefilters.com/colour/105-orange/">105</a>,{" "}
          <a href="https://leefilters.com/colour/134-golden-amber/">134</a>,{" "}
          <a href="https://leefilters.com/colour/135-deep-golden-amber/">135</a>,{" "}
          <a href="https://leefilters.com/colour/158-deep-orange/">158</a>의 그래프 수치를 사용했습니다.
        </p>
        <div className={s.rel}>
          <Link href="/planar/comb">두 행 네온 표시판</Link>
          <Link href="/planar/comb/bench">조립과 견적 검토 →</Link>
        </div>
      </Section>
    </Paper>
  );
}
