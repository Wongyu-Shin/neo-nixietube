import { Lead, Part, Notes, End, Plans, Plan, Plate, Out, Step } from "../ui"
import { Panel } from "./panel"

export const metadata = { title: "8 × 8 점 배열" }
export default function Matrix() {
  return (
    <>
      <Lead
        tag="03　/　점 배열"
        title={
          <>
            열 장의 숫자를
            <br />
            64개의 점으로
          </>
        }
        aside={<Plate name="matrix-array" priority alt="격자 한 칸에 점 하나가 들어간 8행 8열 표시판" />}
        trail={[
          ["edit", "그림 그리기"],
          ["bias", "행과 열"],
          ["code", "코드 저장"],
          ["paper", "종이 본"],
          ["neon", "방전판"],
        ]}
      >
        <p>
          그릴 모양을 바꾸려면 적층 닉시관에서는 철선을 다시 구부려야 합니다. 점 배열은 같은 판에서 숫자와
          글자를 모두 그립니다. 가로 8선과 세로 8선으로 어디까지 가능한지 살펴봅니다.
        </p>
      </Lead>
      <Panel />
      <Part
        id="paper"
        tag="04　/　종이와 철선"
        title="가장자리에서 4 mm면 닿습니다"
        intro="종이 한가운데까지 닿는 펀치가 없어도 됩니다. 폭 8 mm로 먼저 자른 뒤 한 줄씩 구멍을 뚫습니다. 조립한 다음에 이웃한 두 줄의 구멍이 얼마나 잘 맞는지 봅니다."
      >
        <div className="pair">
          <Plate
            name="matrix-sheet"
            alt="한 줄에 지름 6 mm 구멍 여덟 개를 뚫은 띠와 직선 전극"
            caption="구멍마다 양옆 1 mm가 남습니다. 찢어진 띠만 교체할 수 있습니다."
          />
          <Plate
            name="matrix-layers"
            alt="가로선 위에 구멍 뚫린 띠를 깔고 세로선을 얹는 순서"
            caption="철선 중심 사이 1.4 mm에서 지름 0.4 mm를 빼면 표면 사이가 1 mm입니다."
          />
        </div>
        <div className="pair space">
          <div>
            <Step n="01" title="본을 대고 자릅니다">
              <p>
                A4에 실제 크기로 인쇄하고 84 mm 기준선을 잽니다. 1 mm 보드를 자른 뒤 지름 6 mm 펀치로 하나씩
                뚫습니다. 펀치에 들어가는지 자투리로 먼저 시험하세요.
              </p>
            </Step>
            <Step n="02" title="가로선부터 얹습니다">
              <p>
                보안경을 쓰고 84 mm 철선 16개를 자릅니다. 본 위에 투명 필름을 놓고 가로선 8개, 띠 8개,
                세로선 8개 순으로 맞춥니다. 테이프는 구멍 밖에 붙입니다.
              </p>
            </Step>
            <Step n="03" title="모든 교차점을 확인합니다">
              <p>
                한 선의 양 끝은 통해야 합니다. 서로 다른 두 선은 닿으면 안 됩니다. 같은 방향까지 16개 중 두
                선씩 120쌍을 검사합니다. 종이가 눌리거나 선이 처져 닿으면 다시 조립하세요.
              </p>
            </Step>
          </div>
          <div className="stack">
            <p className="note">
              <b>전원을 연결하지 않는 모형입니다.</b> 구멍 중심과 선의 간격을 확인하는 용도입니다. 이 보드를
              진공 용기나 방전판에 넣지 마세요.
            </p>
            <Plans>
              <Plan file="pixels.pdf">A4 절단·배치 본</Plan>
              <Plan file="pixels.step">띠와 철선 24개</Plan>
              <Plan file="pixels-gaps.csv">가로·세로선 사이 거리</Plan>
              <Plan file="pixels-check.csv">교차점 64곳 기록지</Plan>
            </Plans>
            <Plan file="NeoPixels.ino">‘한’ 예제 스케치</Plan>
            <Notes title="LED 시험의 배선과 명령 확인">
              <p>
                <Out href="https://www.analog.com/media/en/technical-documentation/data-sheets/max7219-max7221.pdf#page=5">
                  MAX7219 명령표
                </Out>
                의 표시 시험, 정지, 숫자 해독, 주사 범위, 밝기 순으로 설정한 다음 주소 1~8에 그림을
                보냅니다. 전송 순서는 상위 비트부터입니다.{" "}
                <Out href="https://docs.arduino.cc/language-reference/en/functions/advanced-io/shiftOut">
                  Arduino shiftOut
                </Out>
                과{" "}
                <Out href="https://docs.arduino.cc/static/c57a658e0f7afad334f6f73e82dfd83d/A000066-full-pinout.pdf#page=1">
                  Uno R3 단자도
                </Out>
                로 확인할 수 있습니다.
              </p>
            </Notes>
          </div>
        </div>
      </Part>
      <Part
        id="neon"
        dark
        tag="05　/　실제 기체로 확장하기"
        title="처음 필요한 방전 칸은 네 개입니다"
        intro="공통 기체 속에서 한 칸만 빛나게 하려면 전압을 낮추는 것만으로는 부족합니다. 한 구멍에서 생긴 빛과 전하가 이웃을 먼저 켤 수 있습니다."
      >
        <div className="pair">
          <div>
            <h3>한 점에서 네 점으로</h3>
            <p>
              안전 장비를 갖춘 시험실에서 유리·세라믹 격벽 시편을 씁니다. 첫 한 칸은 전류를 제한한 상태에서
              점화와 소등 문턱의 분포, 켜지는 데 걸리는 시간, 직전 방전 후 쉬어야 하는 시간을 잽니다. 같은
              시험을 전극의 극성을 바꿔 반복합니다.
            </p>
            <p>
              2 × 2는 꺼짐과 켜짐의 조합이 16개입니다. 직전 그림에서 다음 그림으로 256가지 전환을 모두 해
              보고, 영상과 행·열 전류를 함께 기록합니다. 특히 대각선의 두 점을 번갈아 켤 때 나머지 두 점이
              따라오는지 봅니다.
            </p>
            <p>
              두 극성 중 낮은 소등 문턱과 높은 점화 문턱, 배선 손실, 잔류 영향의 상한을 넣어 전압 범위를
              다시 구합니다. 범위가 남고 256개 전환 모두에서 선택한 칸만 기한 안에 켜질 때 다음 크기로
              넘어갑니다. 밝기는 선택 시간이 1/8로 줄어든 조건에서도 따로 잽니다.
            </p>
          </div>
          <div>
            <h3>세 방식에서 배울 점</h3>
            <p>
              <Out href="https://kittenlabs.de/neonmatrix/">KittenLabs NeonMatrix</Out>는 네온 표시등 64개를
              나란히 놓습니다. 칸마다 봉입이 끝나 있어 옆 칸으로 이온이 넘어가지 않습니다. LED 확인 뒤 실제
              네온의 색과 밝기가 궁금할 때 비교할 수 있습니다.
            </p>
            <p>
              <Out href="https://www.lunaweyr.net/oldcomp/burroughs/">Burroughs의 7 × 112 표시판</Out>은
              숨어 있는 방전을 순차적으로 옮겨 표시할 점을 선택했습니다.{" "}
              <Out href="https://www.worldradiohistory.com/Archive-Electronics/60s/69/Electronics-1969-10-13.pdf#page=82">
                당시 자료
              </Out>
              처럼 이웃 칸으로 넘어가는 현상을 주사에 이용할 수도 있습니다.
            </p>
            <p>
              <Out href="https://iopscience.iop.org/article/10.1088/0022-3727/36/6/201">
                교류 플라스마 표시판
              </Out>
              은 절연층 표면의 전하로 상태를 기억합니다. 값싼 시제품에서는 격벽과 막 두께를 일정하게 만드는
              일이 먼저입니다. 여기서는{" "}
              <Out href="https://link.springer.com/article/10.1007/s10825-020-01504-7">
                교차형 메모리의 전압 분할
              </Out>
              을 빌려 가장 단순한 직류 배열의 한계부터 따졌습니다.
            </p>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/nixie/", "적층 닉시관", "숫자 모양을 한 가닥으로 만들기"],
          ["/build/#price", "제작비 계산", "펀치와 모듈을 따로 계산하기"],
        ]}
      />
    </>
  )
}
