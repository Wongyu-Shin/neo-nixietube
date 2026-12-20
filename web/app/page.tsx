import Link from "next/link";
import Hero from "./lab/Hero";
import { Figure, Icon } from "./lab/ui";
import evidence from "./lab/evidence.json";

function Curve() {
  const line = evidence.gases.Ne.raw.map(([p, v]) => [31 + Math.log(p / 0.3) * 49, 166 - (v - 140) * 0.22]);
  return (
    <svg className="trace" viewBox="0 0 345 203" aria-label="네온의 압력과 간격에 따른 점화 전압">
      <defs>
        <pattern id="lattice" width="29" height="29" patternUnits="userSpaceOnUse">
          <path d="M29 0H0V29" fill="none" stroke="#ffffff20" />
        </pattern>
      </defs>
      <rect width="345" height="203" fill="url(#lattice)" />
      <path d={"M" + line.map((x) => x.join(",")).join(" L")} stroke="#ff783c" strokeWidth="2" fill="none" />
      {line.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill="#161615" stroke="#ff8247" strokeWidth="1.6" />
      ))}
      <text x="26" y="34" fill="#aeaeae" fontSize="11">
        Vᵦ / V
      </text>
      <text x="234" y="184" fontSize="11" fill="#aeaeae">
        p·d / Torr·cm
      </text>
      <path d="M116 157V97h37" fill="none" stroke="#ff8548" strokeDasharray="2 3" />
      <text x="157" y="101" fill="#ff935c" fontSize="12">
        169.5 V
      </text>
    </svg>
  );
}
export default function Home() {
  return (
    <>
      <Hero />
      <section className="stories limit">
        <header>
          <h2>연구 노트</h2>
          <Link href="/library">
            전체 자료 <Icon name="arrow" />
          </Link>
        </header>
        <div className="tiles">
          {[
            [
              "/nixie#r1",
              "01   /   HARDWARE",
              "열 개의 숫자, 엉키지 않는 배선",
              "전극 11개의 간격을 다시 설계하고 STEP 파일에서 확인했습니다.",
              <Figure key="i" name="insert-8-49" alt="R1 전극 적층과 배선" />,
            ],
            [
              "/review#data",
              "02   /   PHYSICS",
              "91 V와 170 V, 왜 달랐을까?",
              "같은 조건에 두 답을 낸 계산식을 고치고 외부 실험과 대조했습니다.",
              <Curve key="c" />,
            ],
            [
              "/barometric#copper",
              "03   /   MATERIALS",
              "수은을 뺀 자리에 구리를 넣으면",
              "액체 금속이 하던 일을 접촉, 이동, 발광으로 나누어 봅니다.",
              <Figure key="b" name="baro-8-62" alt="기체 속 구리 입자와 국소 발광" />,
            ],
          ].map(([url, tag, title, body, pic]) => (
            <Link key={String(url)} href={String(url)}>
              <div className="tilePic">{pic}</div>
              <div className="tileText">
                <small>{tag}</small>
                <h3>
                  {title}
                  <Icon name="up" />
                </h3>
                <p>{body}</p>
              </div>
            </Link>
          ))}
        </div>
        <div className="studyLinks">
          <Link href="/discharge#avalanche" className="work">
            <Icon name="book" size={27} />
            <div>
              <h3>전자 한 개부터 시작하기</h3>
              <p>전자 수를 한 세대씩 계산해 방전이 이어지는 조건을 찾습니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/action-plan" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>두 연구의 실행 계획</h3>
              <p>첫 필름부터 외주 시편까지 단계별 도면과 시험표를 엽니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <Link href="/nixie#coupon" className="work">
          <Icon name="cube" size={30} />
          <div>
            <h3>새 설계 · 시동 전극과 이웃 탭</h3>
            <p>간격을 좁히지 않고 탭을 엇갈리게 놓았습니다. 두 도면을 돌려 보고 제작 오차를 바꿔 보세요.</p>
          </div>
          <Icon name="arrow" size={24} />
        </Link>
        <Link href="/lab" className="work">
          <Icon name="lab" size={30} />
          <div>
            <h3>집에서 시작하는 광학 실험</h3>
            <p>예산을 바꾸고, 실물 크기 도면과 구동 코드를 내려받아 결과를 기록하세요.</p>
          </div>
          <Icon name="arrow" size={24} />
        </Link>
      </section>
    </>
  );
}
