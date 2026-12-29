# Neo Nixie Lab

[연구 홈페이지](https://wongyu-shin.github.io/neo-nixietube/) · [제작 순서와 국내 재료비](https://wongyu-shin.github.io/neo-nixietube/build/) · [계산 재현](workshop/README.md) · [웹 개발](web/README.md)

전극을 직접 굽혀 만드는 적층 닉시관과 수은 없이 은빛 액체금속이 움직이는 조명을 연구합니다. 각 설계는 손으로 만들 부품, 작동 원리를 살피는 계산, 실물에서 확인할 결과로 나뉩니다.

[![6·9 위에 8을 얹은 전극 조립체](web/workshop/public/views/three-glass.webp)](https://wongyu-shin.github.io/neo-nixietube/nixie/)

## 먼저 만드는 것

| 주제 | 첫 실험 | 다음 판단 |
| --- | --- | --- |
| [적층 닉시관](https://wongyu-shin.github.io/neo-nixietube/nixie/) | [6과 9 도안](web/workshop/public/plans/pair.pdf)을 실제 크기로 인쇄하고 한 가닥씩 굽혀 유리판 사이에 놓습니다. | [사진 검사](https://wongyu-shin.github.io/neo-nixietube/nixie/check/)와 도통 검사로 가림·휨·선 접촉을 확인한 뒤 세 번째 숫자와 앞뒤 테두리를 비교합니다. |
| [바닥 코일과 세로 원통](https://wongyu-shin.github.io/neo-nixietube/fountain/single/) | [A4 한 장](web/workshop/public/plans/sole-paper.pdf)으로 책상에 세울 크기를 보고, [무전원 받침](https://wongyu-shin.github.io/neo-nixietube/fountain/sole/) 안에 코일을 감춰 봅니다. | [광원을 끈 장면](https://wongyu-shin.github.io/neo-nixietube/fountain/single/#reflection)에서 반사광을 구별합니다. [용기 재료비와 검증 범위](https://wongyu-shin.github.io/neo-nixietube/fountain/single/#home)를 확인합니다. |
| [8 × 8 점 배열](https://wongyu-shin.github.io/neo-nixietube/matrix/) | [종이판](web/workshop/public/plans/pixels.pdf)에 16선을 올려 64개 교차점을 만듭니다. 같은 그림을 5 V LED 모듈로 확인합니다. | 한 칸을 켰을 때 같은 행과 열에 걸리는 전압을 살핍니다. 가스 셀에는 점화와 소등 실측값이 필요합니다. |

가정용 전극은 무전원 조립용입니다. 슬라이드는 간격을 정하는 받침입니다. 직접 가열·봉합하거나 감압하지 마세요. 스케치는 시험대에 맞는 한 종류만 선택합니다. 바닥 코일의 구리 고리 시험은 RodLoop, 옆면 코일과 한 코일 진자는 SpinLoop, LED 표시판은 NeoPixels를 씁니다. 감압과 방전 시험은 용기·밀봉·방호·전기 차단을 검증한 시설에서 진행합니다.

## 숫자를 읽는 기준

- [네온 계산](https://wongyu-shin.github.io/neo-nixietube/nixie/gas/)은 초기 전자의 충돌과 음극에 돌아오는 양전하를 추적합니다. 24 V 자발 점화, 발광 균일도와 수명은 아직 실물에서 확인할 결과입니다.
- [코일 하나와 내컵](https://wongyu-shin.github.io/neo-nixietube/fountain/single/#pool)은 세로로 선 바깥병 안에 작은 컵을 열어 둡니다. 안지름 23 mm, 합금 16 g, 간격 8 mm를 가정했습니다. 유리벽과 금속이 만나는 선의 왕복 폭은 원형 도선과 합금의 손실을 1.25 W로 놓으면 둘레 평균 0.026 mm입니다. 끝선을 더하고 순간 전압 12 V와 전류 3 A 이내로 제한한 같은 파형에서는 이 선이 멈춥니다. 규칙적인 낙하와 접촉대전 발광은 확인되지 않았습니다.
- [바닥 코일 네 개](https://wongyu-shin.github.io/neo-nixietube/fountain/vessel/#height)은 안지름 26 mm, 20 g, 심에서 금속까지 5 mm를 가정합니다. 회전만 시키면 중앙은 움직여도 벽의 접촉선 이동은 0에 가깝습니다. [좌우로 번갈아 밀면](https://wongyu-shin.github.io/neo-nixietube/fountain/rock/) 산화막이 없는 계산에서 벽의 최대 이동은 1.10 mm, 원주 평균은 0.41 mm입니다. [실 두 가닥 도면](web/workshop/public/plans/lateral.pdf)과 [판독기](https://wongyu-shin.github.io/neo-nixietube/fountain/poles/#marks)로 고리의 좌우 이동을 확인합니다. [회전 시험](https://wongyu-shin.github.io/neo-nixietube/fountain/poles/#photo)과 배선이 다릅니다. [한 코일로 밀기](https://wongyu-shin.github.io/neo-nixietube/fountain/swing/)와 [옆면에서 돌리기](https://wongyu-shin.github.io/neo-nixietube/fountain/test/)는 별도 시험대입니다.
- [둘레를 도는 물결](https://wongyu-shin.github.io/neo-nixietube/fountain/orbit/)은 바닥 네 코일의 전류를 각각 조절합니다. 안지름 26 mm, 간격 5 mm의 가정에서 63곳 모두 두 주기 동안 접촉선이 최소 1.16 mm를 오갑니다. 움직이는 부분은 금속 표면의 높은 쪽입니다. [종이 띠](web/workshop/public/plans/orbit-gauge.pdf)로 열린 빈 병에 위치를 표시하고, [네 전극의 신호](https://wongyu-shin.github.io/neo-nixietube/fountain/orbit/#sense)에서 기존 전하가 만드는 신호를 비교합니다. 영상은 외부 빛의 반사를 보여 줍니다.
- [유리봉을 스치는 물결](https://wongyu-shin.github.io/neo-nixietube/fountain/fiber/)은 벽에서 멀리 떨어져 움직이는 금속에 가는 유리봉을 세운 계산입니다. 열린 컵에서 바닥 간격 4 mm, 8.2 Hz를 가정하면 봉을 적시는 폭은 약 0.72 mm입니다. [병 밖에서 보이는 경계](https://wongyu-shin.github.io/neo-nixietube/fountain/fiber/#lens)와 실제 접촉 위치를 구분하고, [종이 도안](web/workshop/public/plans/fiber.pdf)으로 외병의 높이와 받침 폭부터 확인합니다. 금속의 움직임만으로 발광을 판단할 수 없습니다.
- [물로 재는 안지름](https://wongyu-shin.github.io/neo-nixietube/fountain/measure/)은 [A4 눈금](web/workshop/public/plans/gauge.pdf)과 저울로 세 수위의 무게를 비교합니다. [외병을 뺀 한 겹](https://wongyu-shin.github.io/neo-nixietube/fountain/cup/)에서 간격이 4 mm일 때도 같은 벽 전체가 1 mm씩 젖는 목표에는 못 미쳤습니다. [벽에 두 띠를 둔 계산](https://wongyu-shin.github.io/neo-nixietube/fountain/sectors/)에서 금속 중심은 타원을 그립니다. 금속이 떨어지거나 기체가 빛난다는 결과는 아닙니다.
- [코일을 숨긴 받침](https://wongyu-shin.github.io/neo-nixietube/fountain/sole/)은 [A4 한 장](web/workshop/public/plans/sole-paper.pdf)으로 비례를 보고 [부품 일곱 개](web/workshop/public/plans/sole.stl)를 출력해 선 여섯 가닥의 출구와 막대 높이를 맞춥니다. 이 모형에는 병을 올리거나 전원을 연결하지 않습니다.
- [100원 동전 두 장](https://wongyu-shin.github.io/neo-nixietube/fountain/coin/)으로 고정 코일이 가까운 금속에 반응하는지 봅니다. [배치판](web/workshop/public/plans/coin.pdf)과 [동전 전용 회로](web/workshop/public/plans/coin-circuit.pdf)는 아래 W1만 사용합니다. 동전 없이 같은 결과가 나오는 반례와 [계산표](web/workshop/public/plans/coin.csv)를 함께 제공합니다. 전기 신호가 비슷해도 힘은 달라집니다.
- [USB 코일 시험](https://wongyu-shin.github.io/neo-nixietube/fountain/probe/)에서는 받침 아래에 가린 코일의 위치를 찾습니다. [종이 틀](web/workshop/public/plans/probe.pdf)과 [두 겹 나선](web/workshop/public/plans/probe-spiral.pdf)으로 코일을 만들고 [다섯 저항 회로](web/workshop/public/plans/probe-circuit.pdf)와 [RingRead](web/workshop/public/plans/RingRead.ino)로 읽습니다. 매번 USB를 뽑고 위치와 접속을 바꿉니다. 모터 보드, 외부 전원, 금속 고리와 병은 쓰지 않습니다.
- [작은 컵과 외병](https://wongyu-shin.github.io/neo-nixietube/fountain/bottle/)은 시판 진공용 몸통 안에 열린 컵을 둔 경우입니다. [종이 통과 시험](web/workshop/public/plans/bottle.pdf)에서는 지름 27 mm 구멍에 26 mm 원통을 넣으면 한쪽 0.5 mm가 남습니다. 실제 회수 폭과 밀봉 조립체의 압력 정격은 미확인입니다. [국내 비교 견적](https://wongyu-shin.github.io/neo-nixietube/build/?item=shell#price)은 확인한 금액만 더합니다.
- [내벽과 받침 발열](https://wongyu-shin.github.io/neo-nixietube/fountain/liner/)에서는 여섯 접촉면과 감은 선의 굵기를 바꿔 봅니다. 8 mm 간격에서 0.7 mm 선을 100회 감아 구리와 합금의 열을 4 W로 맞춘 계산은 유리에서 평균 0.19 mm, 백운모 두 조각에서 약 0.60 mm입니다. [A4 종이 고리](web/workshop/public/plans/liner.pdf)로 조립 가능성만 확인합니다. 실제 백운모의 젖음과 잔류 전하, 받침 온도는 측정해야 합니다.
- [옆면 코일](https://wongyu-shin.github.io/neo-nixietube/fountain/#glass)은 외부 고정 코일로 연결된 금속 표면을 움직이는 구상입니다. 금속과 유리가 만나는 선의 이동 폭 1.06 mm는 산화막 없이 한 각속도로 돈다고 놓은 계산값입니다. [높이별 유동](https://wongyu-shin.github.io/neo-nixietube/fountain/#height)으로 압력을 별도로 추정하면 문헌과 차이가 납니다. 일정한 방울의 분리나 분사 성능을 전제하지 않습니다.
- [짧은 원통과 코일 하나](https://wongyu-shin.github.io/neo-nixietube/fountain/beat/)는 [A4 한 장](web/workshop/public/plans/pod.pdf)으로 외관의 세 높이를 비교합니다. 금속의 중앙 이동 폭이 1.02 mm에서 0.60 mm로 줄어도 유리벽의 접촉선은 세 경우 모두 멈춰 있습니다. 출력물은 종이 원통을 받치는 용도입니다.
- [표면파](https://wongyu-shin.github.io/neo-nixietube/fountain/waves/)가 크게 보여도 벽에 닿은 부분은 멈출 수 있습니다. 조명 영상에서 움직이는 반사광의 에너지원은 외부 빛입니다. 접촉대전이 빛을 냈는지는 암실에서 따로 판정합니다.
- [벽의 접촉선 판독](https://wongyu-shin.github.io/neo-nixietube/fountain/wall/)은 열린 유리관에 물을 넣어 촬영 위치를 찾는 시험입니다. 외경과 내경을 잰 뒤 도안 3종 중 하나를 선택합니다. [대기압에서의 발광 가능성](https://wongyu-shin.github.io/neo-nixietube/fountain/atmosphere/)은 유리 투과, 표면에 남은 전하, 초기 전자 증폭을 함께 비교합니다. 기체를 가두면 온도와 시간에 따라 압력 차가 생길 수 있습니다.
- [견적표](https://wongyu-shin.github.io/neo-nixietube/build/#price)는 국내 판매 묶음과 배송비를 합산합니다. 빈칸이 남아 있으면 확인분만 표시하며 예산 통과를 판정하지 않습니다.

## 파일 위치

- [workshop](workshop/)에 형상·전자기장·광학 계산, Blender 장면, 검증 코드를 모았습니다. [도면과 표](web/workshop/public/plans/), [브라우저용 3D 모델과 영상](web/workshop/public/views/)은 미리 생성해 두었습니다.
- [web/workshop](web/workshop/)이 현재 사이트입니다. GitHub Pages에는 이 앱의 정적 산출물만 올립니다. [이전 연구 재현 기록](REPRODUCE.md)과 기존 자료는 과거 계산을 비교할 수 있도록 저장소에 보관합니다.

프로젝트 코드는 [MIT](LICENSE), Pretendard는 [SIL OFL](web/workshop/public/Pretendard-OFL.txt)입니다. Cycles 장면의 환경광에는 Poly Haven [Artist Workshop](https://polyhaven.com/a/artist_workshop) CC0 자료를 사용합니다.
