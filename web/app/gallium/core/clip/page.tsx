import Link from "next/link";
import { Paper, Section, Grid } from "../../../lab/ui";
import { Clip } from "../Clip";
import { Path } from "../Common";
import { sha } from "../frames";

export const metadata = { title: "유리관 속 갈륨 시연을 한 장씩 재기" };
export default function Page() {
  return (
    <Paper
      index="03 / GLASS · 02"
      title="은색 덩어리가 얼마나 움직였을까"
      summary="손과 유리관이 함께 움직이는 영상에서는 화면 좌표만 비교하면 안 됩니다. 관 끝에서 얼마나 멀어졌는지를 각 장면에 보이는 관 굵기로 나눠 봅니다."
      sections={[
        ["record", "무엇을 찍었나"],
        ["measure", "원본 위의 자"],
        ["range", "관 굵기와 오차"],
        ["later", "뒤에 남은 것"],
        ["next", "시험에서 기록할 것"],
      ]}
    >
      <Section id="record" n="01 / 05" title="벽의 흔적과 움직임은 함께 나타날 수 있다">
        <p>
          <a href="https://commons.wikimedia.org/wiki/File:Micro-oxidized_non-wall-hanging_metal_gallium.webm">
            François Nguyen의 2024년 시연
          </a>
          에는 유리관 안에서 형태가 바뀌며 이동하는 은빛 영역이 있습니다. 제작자는 갈륨을 조금 산화시켰고,
          반복해서 흔드는 동안 산화막이 벽에 퍼져 관이 회색으로 보인다고 설명합니다.
        </p>
        <p>
          이 영상이 주는 단서는 <b>움직임이 좋아도 유리가 깨끗하게 남았다고 볼 수 없다는 것</b>입니다. 실제
          막의 성분, 두께, 전기 저항을 촬영만으로 알기는 어렵습니다. 합금 조성, 온도, 내부 기체와 압력을
          통제한 비교 자료도 없습니다.
        </p>
        <p>
          인테리어 조명의 목표는 반복 동작 후에도 창을 통해 선명한 금속 반사를 보는 것입니다. 이 때문에{" "}
          <Link href="/gallium/rail">반사광을 보는 창과 움직임이 일어나는 관</Link>을 분리했습니다.
        </p>
      </Section>
      <Section id="measure" n="02 / 05" title="먼저 양쪽 경계를, 그다음 가운데를 읽는다">
        <p>
          빛나는 점은 조명이 바뀌면 이동합니다. 하이라이트 대신 은색 영역 바깥 윤곽의 좌우 중점을 씁니다.
          원본을 열고 네 시각을 차례로 골라 두 분홍선이 윤곽과 맞는지 확인할 수 있습니다.
        </p>
        <Clip />
        <details>
          <summary>출처와 영상이 맞는지 확인하는 방법</summary>
          <p>
            François Nguyen,{" "}
            <a href="https://www.flickr.com/photos/198613871@N06/53485229002/in/dateposted-public/">
              Micro-oxidized non-wall-hanging metal gallium
            </a>
            , 2024. 1. 25.{" "}
            <a href="https://commons.wikimedia.org/wiki/File:Micro-oxidized_non-wall-hanging_metal_gallium.webm">
              Wikimedia Commons의 파일 설명
            </a>
            은 <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>으로 표기합니다. 위의
            좌표와 색 선은 이 연구에서 별도로 덧붙였습니다.
          </p>
          <p>
            원본 WebM은 2,522,115바이트입니다. SHA-256으로 확인하는 값은{" "}
            <code style={{ overflowWrap: "anywhere" }}>{sha}</code>입니다. 0부터 센 프레임 번호를 30으로
            나누면 초가 됩니다. 브라우저가 프레임 시각을 제공하지 않으면 해당 장면이 정확히 일치하는지
            원본으로 다시 확인합니다.
          </p>
        </details>
      </Section>
      <Section id="range" n="03 / 05" title="화면상의 이동과 실제 길이 사이">
        <p>
          161번 장면에서 좌우 경계는 55, 137 픽셀입니다. 중간은 96이고 관 끝은 25이므로 가로 간격은 71입니다.
          세로선에서 읽은 굵기는 294 − 202 = 92입니다. 비율은 71 ÷ 92 = 0.77입니다. 196번에서는 243 ÷ 104 =
          2.34입니다.
        </p>
        <p>
          각 경계에 ±4 픽셀까지 허용하면 중간점이 최대 4 픽셀, 관 끝이 반대로 4 픽셀 움직일 수 있습니다.
          따라서 분자는 ±8, 분모도 ±8로 바뀝니다. 작게 잡을 때는 작은 분자를 큰 분모로 나눕니다. 두 시각의
          비율 차이는 이 조건에서 약 1.16~1.98입니다.
        </p>
        <p>
          ±4는 사람이 경계를 다르게 읽는 경우를 시험한 폭입니다. 유리의 굴절, 관의 원근과 회전, 손떨림, 촬영
          중 거리 변화는 이 폭에 포함되지 않습니다. 투영된 가로 간격과 세로 굵기를 실제 지름이나 mm/s로 바꾸지
          않습니다. 네 장면으로 움직임이 내내 매끄러웠다고 판단할 수도 없습니다.
        </p>
      </Section>
      <Section id="later" n="04 / 05" title="반짝이는 두 곳이 곧 두 방울일까">
        <Grid
          heads={["원본 시각", "관찰", "추가 확인"]}
          rows={[
            [
              "3.9~4.2초",
              "큰 은색 윤곽 주변에 작은 밝은 점이 보입니다.",
              "관을 돌렸을 때 같은 유리 자리에 남는지 추적합니다.",
            ],
            [
              "8.7초 전후",
              "긴 반사와 짧은 반사가 빠르게 바뀝니다.",
              "노출 시간을 짧게 고정하고 옆에서 본 윤곽과 비교합니다.",
            ],
            [
              "15.7~16.7초",
              "둥글게 반짝이는 부분이 화면에서 서로 떨어져 있습니다.",
              "광원을 옮겨도 두 윤곽이 따로 이동하는지 확인합니다.",
            ],
          ]}
        />
        <p>
          이 자료에서는 갈라진 방울 수, 부착량, 전하량을 확정하지 않습니다.{" "}
          <Link href="/gallium/oxide">산소 노출 이력을 나눈 논문</Link>과 함께 보려면, 시연에서 다룬 갈륨과
          논문의 갈륨·인듐 합금을 구분해야 합니다.
        </p>
      </Section>
      <Section id="next" n="05 / 05" title="한 가지 조건만 바꿔도 비교할 수 있게">
        <p>
          가정에서는 <Link href="/gallium/rail/water">물로 하는 촬영 시험</Link>에서 자를 관과 같은 거리에
          두고 휴대폰, 조명, 노출을 고정합니다. 각 회차에 빈 화면, 지나가는 동안의 양쪽 경계, 지나간 직후 같은
          자리, 다시 기울이기 전 같은 자리를 남깁니다. 유리를 흔들어 시연을 재현할 필요가 없습니다.
        </p>
        <p>
          기관의 밀폐 시편에서는 출발 전, 통과 중, 도착의 전극 기록을 이 영상과 같은 시계로 맞춥니다. 관의
          표면 재료, 산소에 노출된 시간, 첫 통과와 재통과를 분리해 기록합니다.
        </p>
        <Path here="clip" />
      </Section>
    </Paper>
  );
}
