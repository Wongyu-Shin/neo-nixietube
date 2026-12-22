import Link from "next/link";
import { Paper, Section, Download } from "../../lab/ui";
import Reader from "./Reader";
export const metadata = { title: "P10 실물 크기 판독 시험" };
export default function Page() {
  return (
    <Paper
      index="01 B  /  READABILITY"
      title="팔을 뻗은 거리에서 읽기"
      summary="자 한 개와 화면으로 실제 전극의 크기를 맞춥니다. 자리가 바뀌는 표시 방식과 망의 가림을 금속 주문 전에 시험합니다."
      sections={[
        ["ruler", "크기와 시험"],
        ["compare", "결과를 비교하는 법"],
      ]}
    >
      <Section id="ruler" title="눈금 양 끝 사이를 50 mm로" n="01 / 02">
        <p>
          자에 맞게 기준선을 조절하고 화면에서 50 cm 떨어져 보세요. 브라우저 확대, 기기 회전, 모니터가 바뀌면
          다시 맞춥니다. 화면이 좁으면 가로로 돌립니다. 눈금이 잘리면 수평으로 움직여 양 끝을 확인합니다.
        </p>
        <Reader />
        <p>
          한 세트에는 열 숫자 × 세 가지 망 조건이 한 번씩 들어 있습니다. 망과 숫자를 함께 섞어 정답을 가린 채
          보여 줍니다. 눈을 가늘게 뜨거나 확대해도 모르겠을 때는 ‘모르겠음’을 고릅니다. 기록은 이 화면
          메모리에만 남습니다. 탭을 닫기 전에 저장하세요.
        </p>
      </Section>
      <Section id="compare" title="정답률과 오독한 쌍을 함께 보기" n="02 / 02">
        <p>
          예를 들어 망이 없을 때도 6과 8을 헷갈리면 먼저 획의 모양을 바꿉니다. 세로망에서만 1을 놓치면 망
          방향이 원인일 수 있습니다. 화면 위쪽 숫자가 한쪽에서만 읽히지 않으면 보는 자세를 점검합니다. 조건당
          열 번은 큰 오류를 찾는 선별용입니다.
        </p>
        <p>
          이 시험은 기체 속 발광을 화면으로 대신합니다. 디스플레이의 픽셀, 주변 조도, 표시 지연, 눈과 손의
          이동이 결과에 포함됩니다. 위치를 외워 맞힐 수도 있습니다. 획 자체를 평가할 때는 낯선 관찰자에게 A4
          창으로 한 글자만 드러내고 위치 단서를 가린 별도 시험을 진행합니다.
        </p>
        <div className="actions">
          <Download file="p10-print.svg">A4 도안</Download>
          <Link href="/planar#screen" className="btn">
            금속망의 가림 계산
          </Link>
          <Link className="btn" href="/planar">
            평면 닉시관
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
