import Link from "next/link";
import Hero from "./lab/Hero";
import { Figure, Icon } from "./lab/ui";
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
        <div className="tiles designs">
          {[
            [
              "/gallium/glass",
              "01   /   CONTACT CHARGING",
              "갈륨은 유리에서 덜 대전될까",
              "전하가 적게 생기는지, 금속막으로 빠져나가는지 구분합니다.",
              <Figure key="g" name="gallium-macro" alt="유리 아래의 두 전극과 표면에 놓인 갈륨 합금 방울" />,
            ],
            [
              "/planar#carrier",
              "02   /   MANUFACTURING",
              "열 개의 전극을 한 번에 맞추는 법",
              "반도체 조립에 쓰는 임시 테두리를 닉시관 전극에 적용했습니다.",
              <Figure key="p" name="p10-open" alt="전극 열 개를 테두리에 붙여 정렬한 평면 전극판" />,
            ],
            [
              "/prism",
              "03   /   HOME OPTICS",
              "투명한 액체에서 은빛이 흐릅니다",
              "프리즘 두 개와 글리세린으로 방울이 갈라지고 합쳐지는 장면을 만듭니다.",
              <Figure key="b" name="prism-78" alt="전반사가 풀리는 곳에 밝은 무늬가 드러난 두 프리즘" />,
            ],
            [
              "/gallium/patch",
              "04   /   CHARGE TRAIL",
              "방울이 2 mm 더 가면",
              "유리에 전하를 조금 남긴 뒤 방울을 더 굴리면, 네온이 빛날 기회가 생길까요?",
              <Figure key="f" name="patch-macro-6" alt="은빛 방울이 지나간 자리에 생긴 주황색 발광 영역" />,
            ],
            [
              "/planar/comb",
              "05   /   NEON DISPLAY",
              "24 V로 두 행의 숫자를 켜려면",
              "한 열의 가는 선 두 가닥을 달구고, 위아래 숫자 중 하나로 전자를 보냅니다.",
              <Figure key="e" name="comb-desk" alt="책상 위의 두 행 네온 표시판에서 아랫줄 6이 빛나는 장면" />,
            ],
            [
              "/gallium/bowl#view",
              "06   /   LIQUID MIRRORS",
              "한 방울이 여섯으로 보이는 관",
              "갈륨 합금의 은빛을 여섯 방향에서 봅니다. 손잡이를 돌리고 안쪽 방울을 따라가 보세요.",
              <Figure key="a" name="bowl-six-0" alt="검은 관의 거울 두 장 안에서 여섯 갈래로 비치는 방울" />,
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
          <Link href="/gallium/shell#view" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>유리 너머 은빛 방울의 힘</h3>
              <p>‘압력 지도’에서 방울을 돌리고 표면을 눌러 보세요. 전하가 방울을 잡아당기는 곳에 색이 나타납니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/shell/card#read" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>방울이 늘어났을까, 내려왔을까</h3>
              <p>가운데 틈이 같은 두 방울을 구별해 보세요. 종이에 확대한 윤곽을 사진으로 읽습니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/bowl/paper#read" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>종이 원판으로 색 바꾸기</h3>
              <p>방울이 어떤 색을 가릴지 A4 한 장으로 확인하세요. 사진 속 원판의 각도도 읽습니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/prism/bubble" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>공기 방울에 비친 은빛</h3>
              <p>사각 병과 종이 한 장으로 곡면의 빛이 움직이는 모습을 비교하세요.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/cups#rig" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>유리와 갈륨 방울을 따로 재기</h3>
              <p>두 시편과 함께 관 속으로 들어갑니다. 실제로 옮은 전하와 막대가 만든 가짜 신호를 가려 보세요.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/cups/return#reader" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>두 번의 이동으로 전하 읽기</h3>
              <p>전압 파일을 짝지어 유리판과 방울에 남은 양을 계산하고 60 Hz 간섭의 영향도 확인합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/peel#view" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>유리에서 떨어지는 갈륨 합금</h3>
              <p>같은 설정 속도에서 한 방울은 깨끗이 떨어지고 다른 방울은 끊어집니다. 영상에서 얻은 입체를 직접 돌려 보세요.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/peel/read#reader" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>전하가 사라졌을까, 놓쳤을까</h3>
              <p>유리 두께와 측정 시점을 바꿔 보세요. 같은 세 전극으로도 모의 전하의 상한을 정할 수 없는 경우가 생깁니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/stagger#rig" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>유리에 남은 두 부호를 한 번에 읽기</h3>
              <p>두 관 위에서 방울을 옮겨 보세요. 도착 때 두 신호가 모두 0이어도 전하가 남을 수 있습니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/stagger/design#select" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>감지선을 어디까지 가릴까</h3>
              <p>117가지 배치에서 전하 부호를 구별하거나 약한 대전의 한도를 재는 데 유리한 쪽을 찾습니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/core" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>유리관 속에서 전하를 두 번 읽기</h3>
              <p>선을 드러내고 방울을 옮기며 유리에 남은 양전하와 음전하를 구분합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/core/work#minimum" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>중력만으로 어디까지 가능할까</h3>
              <p>수직 60 mm와 기울기 11.71°를 비교하고, 에너지에 따라 대전량의 한계를 봅니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/rail" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>두 줄 위에서 색이 바뀌는 금속 방울</h3>
              <p>60 mm를 따라가며 빛을 보고, 두 가닥에 걸친 방울을 뒤집어 봅니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/rail/water" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>물 한 방울로 먼저 확인하기</h3>
              <p>도안대로 두 줄을 놓고 사진에 여섯 곳을 찍어 물의 부피를 추정합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/season#film" className="work">
            <Icon name="book" size={27} />
            <div>
              <h3>4 mm 은빛 방울의 한 바퀴</h3>
              <p>회전하는 액체에서 방울이 떠 있는 원리와 두 막의 작용을 봅니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/track" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>기포 영상에서 직접 속도 재기</h3>
              <p>휴대폰 영상이나 예제를 열고 눈금과 방울을 찍어 CSV를 만듭니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/turn#time" className="work">
            <Icon name="book" size={27} />
            <div>
              <h3>밤새 멈춘 방울의 첫 5초</h3>
              <p>중심은 내려가는데 금속의 한 부분은 유리에 더 가까워집니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/attraction#spread" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>전하가 방울을 붙드는 힘</h3>
              <p>좁은 고리에서 인력이 커지는 경우와 작아지는 경우를 비교합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/force" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>전하가 0인데 금속을 당긴다면</h3>
              <p>유리에 양전하와 음전하를 그리고 금속판에 남는 힘을 확인합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/force/meter" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>두 거리에서 잰 힘</h3>
              <p>오차를 포함해도 한 부호만으로 설명할 수 있는지 계산합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/loupe" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>한 방울을 크게 보는 조명</h3>
              <p>용기를 돌리면 방울이 내려옵니다. 조명과 거울, 밀봉부를 분해해 봅니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/loupe/desk" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>종이로 먼저 맞추는 눈높이</h3>
              <p>5,200원어치 광학 부품과 종이로 크기를 보고 겹친 상의 밝기를 잽니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/transit#pair" className="work">
            <Icon name="cube" size={27} />
            <div>
              <h3>은빛 방울이 내려오는 시간</h3>
              <p>같은 모양으로 출발한 두 방울과 오일의 움직임을 비교합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/gallium/transit/measure" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>영상에서 세 눈금 읽기</h3>
              <p>앞 유리의 눈금이 판정을 바꾸는지 영상과 좌표로 확인합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <div className="studyLinks">
          <Link href="/gallium/avalanche" className="work">
            <Icon name="book" size={27} />
            <div>
              <h3>전자 한 개부터 시작하기</h3>
              <p>유리에 남은 전하가 섬광을 만들 수 있는지 충돌과 이온 귀환을 추적합니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
          <Link href="/action-plan" className="work">
            <Icon name="lab" size={27} />
            <div>
              <h3>두 연구의 실행 계획</h3>
              <p>가정용 도안, 국내 비용표와 전문 시설용 시험표를 엽니다.</p>
            </div>
            <Icon name="arrow" />
          </Link>
        </div>
        <Link href="/gallium#diagnosis" className="work">
          <Icon name="lab" size={30} />
          <div>
            <h3>갈륨 방울이 빛나지 않는 이유 좁히기</h3>
            <p>자국이 남거나 전하가 작을 때, 광검출기에만 빛이 잡힐 때 필요한 대조를 고릅니다.</p>
          </div>
          <Icon name="arrow" size={24} />
        </Link>
        <Link href="/gallium/split" className="work">
          <Icon name="cube" size={30} />
          <div>
            <h3>전극을 떠난 두 방울의 전하</h3>
            <p>마찰전기를 0으로 둔 채 외부 전압으로 한 덩어리의 전하를 나눕니다. 3D 모형과 전류 파형으로 살펴봅니다.</p>
          </div>
          <Icon name="arrow" size={24} />
        </Link>
        <Link href="/gallium/measure" className="work">
          <Icon name="cube" size={30} />
          <div>
            <h3>센서 기록으로 새로 생긴 전하 찾기</h3>
            <p>센서 두 개의 기록을 대조합니다. 합성 신호와 측정 CSV로 세 가지 추정법을 시험하세요.</p>
          </div>
          <Icon name="arrow" size={24} />
        </Link>
        <Link href="/lab" className="work">
          <Icon name="lab" size={30} />
          <div>
            <h3>집에서 시작하는 광학 실험</h3>
            <p>화면에서 닉시관을 읽고 종이와 투명한 액체로 움직이는 빛을 관찰합니다.</p>
          </div>
          <Icon name="arrow" size={24} />
        </Link>
      </section>
    </>
  );
}
