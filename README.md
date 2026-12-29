# Neo Nixie Lab

[연구 홈페이지](https://wongyu-shin.github.io/neo-nixietube/) · [제작 순서와 국내 재료비](https://wongyu-shin.github.io/neo-nixietube/build/) · [계산 재현](workshop/README.md) · [웹 개발](web/README.md)

전극을 직접 굽혀 만드는 적층 닉시관과 수은 없이 은빛 액체금속이 움직이는 조명을 연구합니다. 각 설계는 손으로 만들 부품, 작동 원리를 살피는 계산, 실물에서 확인할 결과로 나뉩니다.

[![6·9 위에 8을 얹은 전극 조립체](web/workshop/public/views/three-glass.webp)](https://wongyu-shin.github.io/neo-nixietube/nixie/)

## 먼저 만드는 것

| 주제 | 첫 실험 | 다음 판단 |
| --- | --- | --- |
| [적층 닉시관](https://wongyu-shin.github.io/neo-nixietube/nixie/) | [6과 9 도안](web/workshop/public/plans/pair.pdf)을 실제 크기로 인쇄하고 한 가닥씩 굽혀 유리판 사이에 놓습니다. | [사진 검사](https://wongyu-shin.github.io/neo-nixietube/nixie/check/)와 도통 검사로 가림·휨·선 접촉을 확인한 뒤 세 번째 숫자와 앞뒤 테두리를 비교합니다. |
| [맨유리와 갈륨 합금](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/) | [전하 상자](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/pail/)에서 종이 모형과 전지로 계측을 확인합니다. | 시험실에서 한 번 접촉한 뒤 남는 전하와 자국을 비교합니다. |
| [8 × 8 점 배열](https://wongyu-shin.github.io/neo-nixietube/matrix/) | [종이판](web/workshop/public/plans/pixels.pdf)에 16선을 올려 64개 교차점을 만듭니다. 같은 그림을 5 V LED 모듈로 확인합니다. | 한 칸을 켰을 때 같은 행과 열에 걸리는 전압을 살핍니다. 가스 셀에는 점화와 소등 실측값이 필요합니다. |

가정에서는 무전원 전극 조립과 건식 저전압 계측을 다룹니다. 유리를 직접 가열·봉합하거나 감압하지 마세요. 갈륨 합금과 기체를 쓰는 재료 시험은 보호·회수 설비가 있는 시험실에서 별도로 진행합니다.

## 숫자를 읽는 기준

- [네온 계산](https://wongyu-shin.github.io/neo-nixietube/nixie/gas/)은 초기 전자의 충돌과 음극에 돌아오는 양전하를 추적합니다. 24 V 자발 점화, 발광 균일도와 수명은 아직 실물에서 확인할 결과입니다.
- [갈륨 합금과 유리](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/#proof)에서 아직 확인할 값은 새 유리 한 장을 떼었을 때 남는 전하의 부호와 양입니다. [유리 자국과 분리 속도](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/#release)는 논문 보충 자료를 다시 읽은 결과입니다. 자국이 없다는 관찰만으로 대전이나 발광을 확인할 수 없습니다.
- [전하 상자의 전압 기록](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/pail/#record)은 유리를 옮긴 뒤 남는 순전하를, [두 채널 파형](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/#meter)은 접촉 지점 가까이에서 분리 전후의 변화를 다룹니다. 웹 예제는 모의실험입니다. 계측과 빛이 재현될 때까지 구동 방식은 보류합니다. [계산 재현](workshop/README.md#맨유리와-갈륨-합금)
- [견적표](https://wongyu-shin.github.io/neo-nixietube/build/#price)는 국내 판매 묶음과 배송비를 합산합니다. 빈칸이 남아 있으면 확인분만 표시하며 예산 통과를 판정하지 않습니다.

## 파일 위치

- [workshop](workshop/)에 형상·전자기장·광학 계산, Blender 장면, 검증 코드를 모았습니다. [도면과 표](web/workshop/public/plans/), [브라우저용 3D 모델과 영상](web/workshop/public/views/)은 미리 생성해 두었습니다.
- [web/workshop](web/workshop/)이 현재 사이트입니다. GitHub Pages에는 이 앱의 정적 산출물만 올립니다. [이전 연구 재현 기록](REPRODUCE.md)과 기존 자료는 과거 계산을 비교할 수 있도록 저장소에 보관합니다.

프로젝트 코드는 [MIT](LICENSE), Pretendard는 [SIL OFL](web/workshop/public/Pretendard-OFL.txt)입니다. Cycles 장면의 환경광에는 Poly Haven [Artist Workshop](https://polyhaven.com/a/artist_workshop) CC0 자료를 사용합니다.
