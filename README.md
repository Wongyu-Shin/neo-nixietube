# Neo Nixie Lab

[연구 홈페이지](https://wongyu-shin.github.io/neo-nixietube/) · [실행 계획](https://wongyu-shin.github.io/neo-nixietube/action-plan/) · [3D 관찰실](https://wongyu-shin.github.io/neo-nixietube/viewer/) · [설계 재검토](https://wongyu-shin.github.io/neo-nixietube/review/) · [자료실](https://wongyu-shin.github.io/neo-nixietube/library/)

두 가지 실내 오브제를 연구한다. 하나는 한 장에서 열 개의 숫자를 잘라내는 평면 가스 표시판이다. 다른 하나는 은빛 방울이 갈라지고 합쳐지는 움직임을 보여 주는 무수은 조명이다. 집에서 할 수 있는 첫 시험과 전문 제작이 필요한 단계, 문헌 관측과 수치 예측을 구분한다.

[![두 줄에 0부터 9까지 배치한 평면 전극](web/public/optics/p10-room.webp)](https://wongyu-shin.github.io/neo-nixietube/planar/)

## 처음 읽는 순서

1. [평면 숫자판](https://wongyu-shin.github.io/neo-nixietube/planar/)에서 지름이 작은 원통에 전극을 포개야 한다는 제약을 풀었다. 선택한 숫자에 따라 빛나는 위치가 달라진다. [실제 크기 판독 시험](https://wongyu-shin.github.io/neo-nixietube/planar/bench/)으로 읽기 편한지 확인한 뒤에만 [고정구와 절단](https://wongyu-shin.github.io/neo-nixietube/planar/fixture/)을 검토한다.
2. [방전 원리](https://wongyu-shin.github.io/neo-nixietube/discharge/)에서 방전이 스스로 유지되는 조건을 확인한다. [24 V 외부 전자원](https://wongyu-shin.github.io/neo-nixietube/planar/electrons/)은 다른 방식으로, 전자를 별도로 공급했을 때의 네온 들뜸과 공간 분포를 계산했다. 숫자 전극의 극성도 달라진다. 저전압 냉음극 점화, 가열을 포함한 전체 소비전력, 실제 조도와 수명은 시편으로 판정한다.
3. [갈륨 합금과 유리](https://wongyu-shin.github.io/neo-nixietube/gallium/)에서는 합금이 흐르는지, 자국을 남기는지, 전하가 생기고 떨어져 남는지, 그 전하가 빛을 내는지 따로 검토한다. 수은과 같은 조건의 맨유리 비교값이 부족하다. 고분자 필름에서 얻은 값을 옮겨 쓰면 안 된다. [산화막이 벗겨지는 실제 윤곽과 전하 판독](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/)에서 실험의 출발점을 볼 수 있다.
4. [접촉 면적의 상하한](https://wongyu-shin.github.io/neo-nixietube/gallium/optics/), [움직이는 방울의 신호](https://wongyu-shin.github.io/neo-nixietube/gallium/measure/), [양면 판독과 전하 부호](https://wongyu-shin.github.io/neo-nixietube/gallium/sign/), [첫 측정 시각과 전하 범위](https://wongyu-shin.github.io/neo-nixietube/gallium/timing/), [표면 누설](https://wongyu-shin.github.io/neo-nixietube/gallium/decay/), [이동 중 재결합](https://wongyu-shin.github.io/neo-nixietube/gallium/slide/), [세 판으로 전하 역산](https://wongyu-shin.github.io/neo-nixietube/gallium/reader/) 순으로 원인을 좁힌다. [기체 증폭](https://wongyu-shin.github.io/neo-nixietube/gallium/avalanche/)과 [유리 뒤 공간](https://wongyu-shin.github.io/neo-nixietube/gallium/back/), [방울이 더 움직인 거리](https://wongyu-shin.github.io/neo-nixietube/gallium/patch/)를 바꿔 보는 계산은 실제 대전량을 넣기 전의 가설 시험이다. 대전이 약하면 [방울의 무게로 마른 두 면을 접촉시키는 방법](https://wongyu-shin.github.io/neo-nixietube/gallium/pressure/)도 비교한다.
5. 가정에서는 [기포와 종이 가림판](https://wongyu-shin.github.io/neo-nixietube/prism/bubble/), [물방울과 줄무늬](https://wongyu-shin.github.io/neo-nixietube/prism/lens/), [두 프리즘 사이의 흐름](https://wongyu-shin.github.io/neo-nixietube/prism/)으로 미감을 따로 평가한다. 부품 공유와 배송을 반영하는 [예산표와 관찰 CSV](https://wongyu-shin.github.io/neo-nixietube/action-plan/#budget)가 있다. 실제 합금의 취급, 밀봉, 기체, 통전 시험은 전문 기관 의뢰 범위다. 수은은 쓰지 않는다.

[오일 속 산소와 정전기의 첫 2초](https://wongyu-shin.github.io/neo-nixietube/gallium/oxygen/)에서는 기름이 유리를 덮은 상태에서도 금속의 어느 부분이 드러나는지에 따라 산소가 모이는 순서가 바뀐다. 유리에 남은 전하를 따로 측정하고 공급량과 대조하는 방법을 담았다.

[![유리 위 갈륨 합금과 양쪽의 가느다란 조명](web/public/optics/gallium-room.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/)

## 두 조각으로 열 숫자를 고르는 24 V 표시판

[![한 열의 두 선을 데워 숫자 6을 선택한 모습](web/public/optics/comb-desk.webp)](https://wongyu-shin.github.io/neo-nixietube/planar/comb/)

- [표시판과 전자 경로](https://wongyu-shin.github.io/neo-nixietube/planar/comb/field/)에서 두 행으로 나눈 금속판과 다섯 쌍의 열선, 가림판 전압을 비교했다. 열선이 전자를 방출할 때의 네온 발광을 계산했다. 기존 냉음극관의 24 V 자기 점화는 입증하지 못했다.
- [3D 조립체](https://wongyu-shin.github.io/neo-nixietube/viewer/?model=comb&digit=6)에서 숫자를 고른다. [잔열에 따른 구동](https://wongyu-shin.github.io/neo-nixietube/planar/comb/clock/)과 [반사광과 필터](https://wongyu-shin.github.io/neo-nixietube/planar/comb/optics/)에서 속도와 밝기를 비교한다.
- [종이 판독표와 시험편 견적](https://wongyu-shin.github.io/neo-nixietube/planar/comb/bench/)에서 집에서 확인할 판독성과 전문 시험의 접합·밀봉·발광 조건을 나눴다. STEP은 압력 차가 없는 내부 전극 조립도다.

## 방울과 유리에 남은 전하를 구분하기

[![곡면 전극 안의 은빛 방울과 유리](web/public/optics/shell-cup-2.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/)

- [3D 압력 지도](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/#view)에서 방울을 돌려 보고 표면을 짚는다. 곡면과 평판에서 같은 전하를 주어도 압력이 최대인 곳이 다르다. 전하를 크게 하면 방울이 길어져 유리에 닿을 수 있다.
- [유리 위 자국의 역할](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/wall/#response)에서 방울을 +90 pC로 두고 자국을 −36 pC에서 −54 pC로 바꾸면 계산한 가로 힘의 방향이 바뀐다. 전하량은 시험 입력이다. 마른 유리에서 합금이 실제로 얻는 값은 [동시 측정](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/)이 필요하다.
- [180배로 그린 A4](web/public/lab/metal-shell-card.pdf)에서 가운데 틈이 같은 두 윤곽의 양 끝을 비교한다. [사진 판독](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/card/#read), [실물 크기에서 빛이 퍼지는 계산](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/trace/#three), [전선 길이와 누설](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/leads/) 순서로 실패 원인을 좁힌다.
- [계산표 44개와 원자료 필터](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/audit/#data)에서 전극 768개, 표면의 안정성, 틈의 밝기와 회로 검산을 확인한다. 모형의 범위와 다시 계산하는 방법은 [재현 문서](REPRODUCE.md#유리-밖-전극과-갈륨-방울)를 따른다.

## 거울 두 장과 은빛 한 방울

[![검은 관 안쪽에서 여섯 방향으로 비친 방울](web/public/optics/bowl-six-0.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/)

- [손잡이를 돌리는 3D](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/#view)에서 거울 속 여섯 상과 안쪽의 방울 하나를 나란히 본다. 외부 조명이 금속에 비치며 생기는 선이다. [두 가지 마찰 모형](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/drive/)을 선택하면 돌린 후에도 방울이 기울어져 있는 경우와 아래로 돌아오는 경우를 비교할 수 있다.
- 집에서는 [한 장짜리 색 표적](web/public/lab/metal-bowl-shutter.pdf)을 실제 크기로 뽑아 [브라우저에서 사진의 위치와 색](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/paper/#read)을 읽는다. 그다음 [거울과 종이](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/bench/)로 상의 간격을 시험한다. 두 장의 판을 구할 수 있는지와 예산을 확인한 뒤 진행한다. 실제 합금은 전문 밀폐·누설·충격 검증이 필요한 연구 단계다.
- [고속 촬영 6편 중 곡면 영상의 97개 윤곽](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/motion/)을 같은 부피의 3차원 형상으로 복원했다. 갈륨을 증착한 곡면과 맨유리는 서로 다른 계면이다. [영상만으로 전기력을 분리할 수 없는 예](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/switch/)와 [13쌍의 위치를 대조하는 판독기](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/reader/)를 함께 제공한다.
- [실험 자료와 다시 계산할 파일](https://wongyu-shin.github.io/neo-nixietube/gallium/bowl/audit/)에서 원본 DOI와 파일 지문, 조립체와 회로, 수치표를 확인한다. 조명과 카메라를 바꾼 광선 추적과 실제 촬영에서 추출한 값은 출처를 구분했다.

## 금속 방울을 벽에서 띄운 채 보여 주는 오브제

[![두 막과 4 mm 방울이 들어간 원통](web/public/optics/oildrum-pair-1200.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/season/#film)

[회전 수조](https://wongyu-shin.github.io/neo-nixietube/gallium/orbit/) 안의 액체가 오른쪽에서 올라오는 동안 무거운 방울은 가라앉는다. 두 운동을 맞춰 금속이 벽과 접촉하는 시간을 줄이는 설계다. [두 막이 만드는 앞뒤 흐름](https://wongyu-shin.github.io/neo-nixietube/gallium/center/)을 계산하고, [4 mm 합금과 10,000 cSt 오일](https://wongyu-shin.github.io/neo-nixietube/gallium/season/)에서 18~30°C를 비교했다. 빛은 외부 광원의 반사다.

- [3D 조립체](https://wongyu-shin.github.io/neo-nixietube/viewer/?model=oildrum)는 300초 궤도를 재생한다. 5분간의 수치 실험은 벽에서 이미 떨어진 방울로 시작한다. 출발, 정전 후 회복, 누출과 수명은 전문 시설에서 확인할 항목이다.
- [영상 속 방울 측정](https://wongyu-shin.github.io/neo-nixietube/gallium/track/)은 브라우저에서 파일을 읽는다. 같은 계산으로 두 렌더 영상의 355장을 재검사했다. 집에서 찍은 기포로 눈금과 반사를 확인할 수 있다. 기포는 떠오르므로 두 막의 깊이 복원 효과가 반대다.

- [밤새 멈춘 방울과 유리 사이](https://wongyu-shin.github.io/neo-nixietube/gallium/park/)에서 오일이 빠지는 속도와 [8시간 뒤의 3D 모형](https://wongyu-shin.github.io/neo-nixietube/viewer/?model=settled)을 비교한다. 평판 계산에서 가장 얇은 곳은 중심에서 0.932 mm 떨어진 고리다. 고리의 예상 두께 0.56 µm는 막이 이어지는 경우에 한한다.

- [검은 고리와 가까운 면적](https://wongyu-shin.github.io/neo-nixietube/gallium/halo/#camera)에서 카메라 흐림과 잘림을 비교하고 [반사광으로 면적과 전하의 상한](https://wongyu-shin.github.io/neo-nixietube/gallium/halo/#area)을 계산한다. 기준 조건에서 프리즘 내부 80°로 한 번 읽었을 때 10 nm 이하인 면적의 계산 범위는 0~0.0212 mm²다. 광학 상수와 허용 오차를 바꾸면 범위도 달라진다.

## 유리에서 물러나는 순간

[![유리 천장에서 길게 늘어나는 방울](web/public/optics/turn-detail-5600.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/turn/#time)

[하중을 뒤집은 4 mm 방울](https://wongyu-shin.github.io/neo-nixietube/gallium/turn/#gap)의 중심은 약 0.31초에 0.1 mm 움직인다. 가장 좁은 틈은 약 5.63초 뒤에야 0.1 mm가 된다. 연속적인 오일막과 평면을 가정한 계산이다. [영상](web/public/optics/turn-flow.mp4)은 마지막 약 35 ms를 1초로 늘렸고 [3D 관찰실](https://wongyu-shin.github.io/neo-nixietube/viewer/?model=turn)에서는 같은 단면을 회전해 비교한다.

[고리의 폭과 전하를 조절](https://wongyu-shin.github.io/neo-nixietube/gallium/attraction/#spread)해 총전하가 같은 경우와 면적당 전하가 같은 경우를 비교한다. 폭을 줄이면 두 가정이 예측하는 힘은 반대로 변한다. [방울의 전기장과 유막을 함께 계산한 24개 조건](https://wongyu-shin.github.io/neo-nixietube/gallium/attraction/#time)은 가정한 전하가 남아 있을 때의 민감도다. 40 pC의 생성이나 8시간 보존을 관측한 결과로 쓰지 않는다.

## 용기 속을 가로지르는 시간

[![금속 방울과 오일이 든 유리 용기](web/public/optics/transit-whole-1430.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/transit/)

[위 유리에서 바닥 앞까지](https://wongyu-shin.github.io/neo-nixietube/gallium/transit/#pair) 같은 오일과 같은 4 mm 방울의 움직임을 비교한다. 반대편까지 0.1 mm 남는 시각은 표면이 구속되면 5.93초, 표면의 전단력이 없으면 2.12초다. 출발점은 이미 유리와 약 0.106 mm 떨어져 있다. 이전 분리 모형과 출발 속도가 달라 전체 반전 시간으로 합산할 수 없다.

[세 눈금 분석기](https://wongyu-shin.github.io/neo-nixietube/gallium/transit/measure/)에서 202장의 광선 추적 영상과 내 촬영 자료를 읽을 수 있다. 앞면 눈금만 사용하면 자유 표면에서 바닥 쪽 1 mm와 가운데 3 mm의 시간 비율이 0.887로 바뀌어 고정 조건 범위에 들어간다. 굴절과 깊이를 보정하면 0.709다. 두 가정이 겹치는 촬영 오차를 확인한 뒤에만 움직임을 비교한다. 이 비교로 대전량이나 실제 산화막의 유무를 정할 수 없다.

## 책상 위에서 한 방울을 크게 보는 조명

[은빛 방울과 확대경](https://wongyu-shin.github.io/neo-nixietube/gallium/loupe/)은 4 mm 합금 한 방울을 담은 회전식 유리조를 고정 렌즈로 본다. 오일 속에서 내려오는 149개 형상을 렌즈·창을 거쳐 광선 추적했다. 외부광을 반사하는 오브제다. 마찰전기로 빛나는지 판단할 때는 별도로 차광하고 전하와 빛을 잰다.

- [3D 조립](https://wongyu-shin.github.io/neo-nixietube/viewer/?model=loupe)에서 용기와 렌즈를 분해하고 거울을 넣거나 뺄 수 있다. 앞 유리와 오일을 함께 고려하면 렌즈에서 350 mm 떨어진 자리에서 4 mm 지름의 가로 시각은 약 1.97배가 된다.
- [종이와 거울](https://wongyu-shin.github.io/neo-nixietube/gallium/loupe/desk/)에서 A4 두 장으로 위치를 잡고 초점거리와 사진 속 곁상을 비교한다. 실내 확산광을 쓰고 확대경은 직사광선을 피해 덮어 둔다. 국내 광학 부품 3개 표시가 합계 5,200원에 운송·거치·조명·밀봉 비용을 더해 예산을 비교한다.
- [막과 오일 통로](https://wongyu-shin.github.io/neo-nixietube/gallium/loupe/seal/)에서 3D 부품과 빈 공간을 따로 받는다. 18~30°C의 열팽창과 산소 이동을 계산하고 초기에 녹아 있는 산소와 접합부로 들어올 수 있는 양을 분리했다. 밀봉 제작·노출 방지·저온 운송·내구 시험과 견적은 제작사가 확인할 사항이다.

## 유리의 전하를 읽기 위한 계측 시험

[![유리조 위의 전극과 아래로 이동한 방울](web/public/optics/quiet-whole-0.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/relax/)

금속과 벽에 각각 반대 부호로 40 pC가 있는 모의 시료에서, 두 전하가 가까우면 한 전극에는 9.81 fC만 보인다. 같은 시료에서 방울을 중앙으로 옮기면 9,970 fC 가까이 보인다. [표면에 남은 전하](https://wongyu-shin.github.io/neo-nixietube/gallium/memory/)와 [방울이 지나갈 때의 두 전선](https://wongyu-shin.github.io/neo-nixietube/gallium/pass/)에서 위치, 시간과 초기 전하를 바꿀 수 있다.

[움직이는 금속판](https://wongyu-shin.github.io/neo-nixietube/gallium/vane/#dry)만으로는 유리 안쪽 고리의 1 pC와 바깥쪽에 퍼진 약 0.922 pC를 구별하지 못한다. [고정식 두 기판](https://wongyu-shin.github.io/neo-nixietube/gallium/relax/#cell)은 오일과 유리의 전하가 서로 다른 속도로 줄어드는 경우를 이용한다. [원시 전압 CSV](https://wongyu-shin.github.io/neo-nixietube/gallium/current/#volts)에서는 22 pF, 시간비 5배, 두 채널의 예시를 시험한다. 12분 46초 기준으로 전압 오차 10 µV와 보정 후 잔여 전류 0.02 fA를 요구한다. 이 수치들은 밀봉 시편을 맡기기 전에 확인할 계측 목표다. 기체 속 맨유리에서 일어나는 접촉 대전의 증거로 쓰지 않는다.

## 방울이 지나간 유리의 양·음 전하를 구별하는 장치

[![앞 유리와 지지벽, 감지막, 뒤 전극을 분리한 모습](web/public/optics/head-open-0.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/force/head/)

- [검출기 조립과 단면](https://wongyu-shin.github.io/neo-nixietube/gallium/force/head/#parts)에서 빈 유리 셀과 교정판을 바꿔 본다. 직경 40 mm의 조립 도면이다. 노출된 합금 없이 빈 동작부터 확인한다.
- [배기구와 이동](https://wongyu-shin.github.io/neo-nixietube/gallium/force/travel/)에서 1,440개 예비 조건을 비교했다. [원형 창의 판정 한계](https://wongyu-shin.github.io/neo-nixietube/gallium/force/window/)는 300 → 65 µm, 반경 오차 50 µm에서 약 7.85배다. 유리 한 면에 고정된 전하, 평행한 틈, 접지 경계가 필요하다.
- [24비트 기록과 배경 오차](https://wongyu-shin.github.io/neo-nixietube/gallium/force/gauge/)는 계기 자체의 힘과 초기 전기장의 영향을 구분한다. 입력 예시는 계산값이다. 빈 기체실에서 실제 합금을 접촉시키고 회수하는 장치나 실측값은 포함하지 않는다.

## 전하의 합과 힘을 넘어 부호가 남은 위치까지 읽기

[![두 유리관에 걸친 은빛 방울의 단면](web/public/optics/rail-section-0.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/)

[두 가닥 위에서 색이 바뀌는 금속 방울](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/)은 창과 접촉면을 분리한 오브제 설계다. 3D 모형에서 방울을 들어 올리면 유리관과 닿은 두 면이 보인다. [60 mm 이동 영상](web/public/optics/rail-flow.mp4)의 빛은 고정된 뒤판의 반사광이다. 실물의 흐름과 자발 방전은 아직 확인하지 않았다.

- [접촉 폭](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/shape/)과 [아래로 빠지는 경계](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/load/)에서 시작해 [잘 움직이는 표면에서 얻을 전하와 필요한 일](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/slide/)을 비교한다. 면적당 남는 전하는 실험 입력이다.
- [세로 칸막이](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/color/)는 위치에 따라 비치는 빛을 나눈다. [기울어진 가림판](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/shade/)은 두 관에 걸리는 긴 색선을 줄인다. 평평한 판 두 개로 바꿨을 때의 손실도 계산했다.
- [집에서는 물로](https://wongyu-shin.github.io/neo-nixietube/gallium/rail/water/) 시작한다. [A4 도안](web/public/lab/metal-rail-water.pdf)으로 PTFE 튜브 두 가닥을 놓고 사진에서 점 여섯 개를 고른다. 촬영 기기와 받침을 갖춘 경우 예산은 10,166원이다. 합금·밀봉 가공 비용은 별도다.

[![액정 아래 두 경로로 빛을 보내는 교정대](web/public/optics/tilt-bench-0.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/)

[액정 전하 판독기](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/)는 유리 위 전하를 아홉 곳으로 나눠 읽는 실험실 제안이다. [이온의 이동](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/field/)과 [두 방향의 전반사](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/reflection/)를 계산한다. 부호가 섞여 총전하가 0일 때도 가상 사진으로 복원한다. 합금의 대전량을 실측한 결과는 아직 없다.

- [밝기 CSV 판독기](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/read/)에서는 이온 농도나 시각이 다를 때의 오차를 본다. [투명 잔막](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/skin/)에서는 360곳의 밝기로 아홉 전하와 27곳의 막 두께를 함께 추정한다.
- [교정판과 촬영 횟수](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/calibration/)에서 합금 없이 부호를 확인한다. [3D 조립도와 비용](https://wongyu-shin.github.io/neo-nixietube/gallium/tilt/bench/)은 국내 비교품 소계만 666,800원이다. 가정용 첫 시험에서는 [종이와 거울](https://wongyu-shin.github.io/neo-nixietube/gallium/loupe/desk/)로 반사광을 먼저 확인한다.

## 유리에 금속이 남을 때와 막이 벗겨질 때

[![넓은 고정부와 좁은 고정부 아래에서 다른 모양이 되는 은빛 방울](web/public/optics/peel-duet-0.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/#view)

갈륨·인듐 합금 방울이 유리에서 움직여도 산화막 일부가 바닥에 붙어 있을 수 있다. [Jung 등, 2025](https://www.nature.com/articles/s41467-025-66383-7)의 보충 영상 6편을 분석했다. 두 실험의 설정 속도는 초당 3 µm로 같다. 넓게 잡은 방울의 밑면은 좁아졌다. 가늘게 잡은 방울은 가운데가 끊어졌고 유리에 금속이 남았다. 처음 부피와 화면에서 읽은 속도도 달라서 고정 폭 하나로 결과를 설명할 수 없다. 이 논문은 대전량을 측정하지 않았다.

- [583개 윤곽과 3D](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/#view)에서 방울을 돌리고 실제 시간으로 재생하거나 원하는 순간을 GLB로 저장한다. [경계와 표식](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/edge/)을 따로 추적한 다음 [보이지 않는 깊이](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/skin/)와 [표면장력만으로 예측한 윤곽](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/mechanics/)을 검토한다.
- [전극과 정지 시점 11,168가지](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/panel/)를 비교했다. [전하 판독기](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/read/#reader)에서 합금의 전압이 매번 변하고 유리 전하가 사라지는 시간이 미지인 모의 기록을 판독한다. 유리에 처음 남기는 양을 0.05 µC/m²로 가정하고 판독 오차를 각각 ±5 fC까지 허용했다. 균일한 전하가 한 가지 시간 상수로 줄어든다면, 멈추지 않은 예에서는 양과 음 모두 상한을 정할 수 없다. 전극 경계 반경을 0.6·1.2·1.9 mm로 두고 분리 뒤 280번 자세에서 60초간 추가로 읽는 예에서는 약 +0.012~+0.266 µC/m²가 남는다. 모의 기록과 양립하는 초깃값의 범위다.
- [시험 순서와 비용](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/test/)은 집에서 하는 광학 확인, 합금이 필요 없는 회로 대조, 전문 기관의 밀폐 시편 측정을 구분한다. [근거와 검산](https://wongyu-shin.github.io/neo-nixietube/gallium/peel/audit/)에서 원본, 수치표, 다시 계산하는 명령을 확인한다.

## 유리판과 방울에 남은 전하를 따로 재기

[![유리판에서 떨어진 갈륨 합금과 마주 보는 두 관](web/public/optics/cups-centre-0.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/#rig)

유리에서 방울이 떨어진 뒤에 순전하가 얼마나 남을까. [마주 보는 두 감지관의 3D 장치](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/#rig)에서는 중앙에서 두 시편을 접촉시키기 전과 분리한 후에 같은 길을 반대로 움직인다. 막대와 홀더가 만든 신호를 비교하기 위해서다.

- [왕복 판독기](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/return/#reader)는 두 전압 CSV로 정지 위치의 차이와 49개 위치의 파형을 대조한다. [전위 지도](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/field/#map)와 [숨은 전하](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/limits/)에서 실제 전하가 있어도 겉으로는 0에 가까운 신호를 확인한다.
- [열린 관의 오차](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/guard/)는 양쪽의 보호 길이 20 mm와 명시한 치수·절연 조건에서 가중치 오차가 0.074% 아래임을 보인다. 전하 소실, 이송 중 오염, 회로 오차를 따로 합쳐야 한다.
- [60 Hz와 120 Hz 간섭](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/circuit/#comb), [이송과 흔들림](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/build/#speed), [재계산 파일](https://wongyu-shin.github.io/neo-nixietube/gallium/cups/audit/)로 결과의 민감도를 확인한다. 현재 수치는 영상에서 얻은 치수와 모의 전하를 사용한다. 실제 금속 검사는 시료 회수와 2차 밀폐가 가능한 기관을 전제로 한다.

## 두 관에서 같은 순간의 전하를 읽기

[![두 선을 서로 반대 구간에서만 드러낸 조립도](web/public/optics/stagger-split--14.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/#rig)

[3D 전극과 이동 기록](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/#rig)에서 ‘앞쪽 + 뒤쪽 −’와 ‘숨은 네 구간’을 도착 시점에 비교한다. 두 경우 모두 유리에 두 부호가 남는다. [두 부호가 꼭 필요한 조건](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/proof/)은 첫 경우에만 확인된다. [네 구간의 반례](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/blind/)에서는 전하의 절댓값 합이 약 30.21 pC인데 계산한 두 도착 신호가 모두 0이다. 실제 갈륨 합금이 남긴 양은 별도로 측정해야 한다.

- [117개 전극 배치](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/design/)에서 두 부호를 가려내기와 한 부호의 전하량을 제한하기에 유리한 구조를 비교한다.
- [모의 전압 파일](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/decode/)로 회로 오차를 계산한다. [금속 모형을 이용한 교정](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/calibrate/)에서 실제 계기에 요구되는 정밀도를 확인하고 [480개 조건과 대조 실험](https://wongyu-shin.github.io/neo-nixietube/gallium/stagger/audit/)으로 넘어간다.

## 방울이 지나간 관의 가운데만 읽을 수 있다면

[![두 유리관 위의 갈륨 합금과 관 속 금속선](web/public/optics/core-inner-7.webp)](https://wongyu-shin.github.io/neo-nixietube/gallium/core/)

[유리관 속 전극](https://wongyu-shin.github.io/neo-nixietube/gallium/core/#rig)은 밀봉된 합금과 분리된 통로에 가는 선 두 개를 넣고 양쪽을 황동관으로 감싼다. [공개 영상에서 관 기준으로 이동을 재고](https://wongyu-shin.github.io/neo-nixietube/gallium/core/clip/) [전극 길이](https://wongyu-shin.github.io/neo-nixietube/gallium/core/window/)와 [공간별 전기장](https://wongyu-shin.github.io/neo-nixietube/gallium/core/field/)을 바꿔 본다.

- [두 부호 시험](https://wongyu-shin.github.io/neo-nixietube/gallium/core/polarity/)에서는 통과하는 방울의 중간과 끝을 비교한다. 유리에 +30.21 pC와 −30.21 pC가 남는 가상 입력에서 양전하와 음전하가 각각 필요했던 시점을 판별한다. 이 입력이 실제 합금에서 생겼는지, 두 부호가 동시에 남았는지는 확인할 항목이다.
- [전압 CSV](https://wongyu-shin.github.io/neo-nixietube/gallium/core/meter/#convert)를 복원하고 [증폭기](https://wongyu-shin.github.io/neo-nixietube/gallium/core/circuit/)의 판독 시각·잔류 전류와 [검산](https://wongyu-shin.github.io/neo-nixietube/gallium/core/audit/)의 구간별 오차를 비교한다. [조립과 비용](https://wongyu-shin.github.io/neo-nixietube/gallium/core/fixture/)은 황동선의 장력과 5°C 변화로 생기는 차이를 보여 준다.
- [중력과 에너지 하한](https://wongyu-shin.github.io/neo-nixietube/gallium/core/work/#minimum)에서 0.22 g이 수직 60 mm를 움직이는 동안 쓸 수 있는 일은 129.45 µJ다. 맨유리 형상에 폭 3.02 mm 이상으로 단일 부호가 고르게 남고 방울이 반대 전하를 유지할 때, FEP 실험의 133.24 µC/m²를 그대로 넣으면 저장 에너지가 최소 132.01 µJ다. 이 조건에서는 중력 이외의 에너지원이나 분포 변화가 필요하다. `python3 sim/core_certificate.py`로 정수와 분수를 써서 다시 확인한다.

## 갈륨과 유리에서 먼저 확인할 것

[유리와 합금에서 확인된 근거](https://wongyu-shin.github.io/neo-nixietube/gallium/glass/)를 재료·운동·측정량별로 고른다. 유리와 합금이 떨어진 뒤 실제 전하를 비교할 자료가 부족하다. 잔류막 관찰과 다른 고분자의 전하 측정을 구분한다. 장치가 있다면 [현상별 시험 선택](https://wongyu-shin.github.io/neo-nixietube/gallium/#diagnosis)에서 시작한다. 갈륨 합금이 유리에 남기는 전하가 적다는 가설은 접촉 직후와 방전 뒤를 구분해야 판정할 수 있다. 지금까지 확인한 필름 실험과 산화막 관찰만으로 유리 위 대전량을 정할 수 없다.

| 질문 | 관찰과 계산 |
| --- | --- |
| 순전하가 작아도 두 부호가 남았을까 | [유리에 전하를 그리면](https://wongyu-shin.github.io/neo-nixietube/gallium/force/) 각 부호가 만드는 힘을 볼 수 있다. [측정 순서와 CSV 판정](https://wongyu-shin.github.io/neo-nixietube/gallium/force/meter/)에서 오차를 반영하고 [한 부호의 한계](https://wongyu-shin.github.io/neo-nixietube/gallium/force/proof/)를 검산한다. |
| 같은 판독값을 만드는 원인은 | [다섯 조건 비교](https://wongyu-shin.github.io/neo-nixietube/gallium/glass/#together)로 실제 분리 면적, 극성, 누설, 계기 감도를 따로 바꾼다. |
| 한 번 닿고 얼마나 남았나 | [한 방울의 3D 구조와 운동](https://wongyu-shin.github.io/neo-nixietube/gallium/bounce/)에서 충돌 전후 같은 위치를 비교한다. [전압 파형 판독기](https://wongyu-shin.github.io/neo-nixietube/gallium/catch/)로 11가지 예시와 사용자 CSV를 검사한다. 붙은 경우와 읽을 때까지 전하가 사라진 경우를 분리한다. |
| 센서가 실험을 바꿀까 | [가까운 전극과 옆면 두 띠](https://wongyu-shin.github.io/neo-nixietube/gallium/sleeve/)의 감도와 [네온 속 충돌 지도](https://wongyu-shin.github.io/neo-nixietube/gallium/lift/)를 비교한다. 같은 +40 pC와 20 Torr에서도 측정 전극이 초기 증식의 예측을 바꿀 수 있다. |
| 같은 세 신호에서 다른 결론이 가능한가 | [동심원 기판과 두 자국](https://wongyu-shin.github.io/neo-nixietube/gallium/annular/)에서 29가지 설계, 전하 분포가 두 종류일 때의 구분, 분포를 모를 때의 반례를 비교한다. 양면 기판의 가공 자료와 A4 검사용 도면을 제공한다. |
| 접촉대전량이 0이면 | [네 전극과 두 방울](https://wongyu-shin.github.io/neo-nixietube/gallium/split/)은 외부 전압과 분리에 드는 일로 금속에 반대 전하를 나눠 준다. [판과 받침](https://wongyu-shin.github.io/neo-nixietube/gallium/posts/), [기체에서의 전자 귀환](https://wongyu-shin.github.io/neo-nixietube/gallium/twins/)을 따로 계산한다. 수동식 기압계 발광을 증명하는 방법과 구별한다. |
| 분리 뒤 전하가 남았나 | [움직이는 구간의 전류](https://wongyu-shin.github.io/neo-nixietube/gallium/ammeter/)가 커도 누설이 클 수 있다. [주기 끝 판독기](https://wongyu-shin.github.io/neo-nixietube/gallium/loop/)는 50 mV 진단에서 전압을 원래대로 돌린 시점의 전하량과 오차 범위를 계산한다. |
| 은빛 흔적은 어느 순간에 생기나 | [산소 이력과 세 사진 대조](https://wongyu-shin.github.io/neo-nixietube/gallium/oxide/)에서 갈륨·인듐 원 논문과 갈륨·인듐·주석 후속 시험을 분리했다. [자국이 방울과 전기적으로 연결될 때](https://wongyu-shin.github.io/neo-nixietube/gallium/streak/)는 같은 전하도 전기장에 미치는 영향이 달라진다. |
| 두 장을 쓰면 어떻게 되나 | [접촉과 힘](https://wongyu-shin.github.io/neo-nixietube/gallium/bridge/), [전하 부호](https://wongyu-shin.github.io/neo-nixietube/gallium/facing/), [얇은 안판의 양쪽](https://wongyu-shin.github.io/neo-nixietube/gallium/liner/), [판의 휨](https://wongyu-shin.github.io/neo-nixietube/gallium/flex/)을 따로 계산했다. 반대 부호가 저절로 만들어지는지는 미확인이다. |
| 두 면에서 각각 얼마가 생겼나 | [원판과 고리](https://wongyu-shin.github.io/neo-nixietube/gallium/rings/)로 양면 전하와 방울 전위의 영향을 분리한다. 유리 바깥에 붙는 전극의 치수, 제작 공차와 기기 오차를 비교하고 CSV로 검산한다. |
| 일찍 읽어도 왜 0으로 보이나 | [접촉선이 물러난 뒤의 시간](https://wongyu-shin.github.io/neo-nixietube/gallium/release/)에 따라 고리 신호가 달라진다. 가상 입력 6 µC/m²가 0.1 ms마다 약 37%씩 남으면 세 설계 모두 예시 판독 오차 안에 든다. 실제 합금의 수명은 미확정이다. |
| 계측기가 놓친 양을 제한할 수 있나 | [모서리의 감도](https://wongyu-shin.github.io/neo-nixietube/gallium/rim/)와 [여섯 값이 일치하는 반례](https://wongyu-shin.github.io/neo-nixietube/gallium/balance/)로 판독 조건을 점검한다. [전자가 얻을 에너지](https://wongyu-shin.github.io/neo-nixietube/gallium/voltage/)에서 같은 두 신호도 언제 읽는가에 따라 달라지는 전위차 상한을 본다. |
| 아무 전하도 감지하지 못했다면 | [원판과 고리로 함께 읽는 이동과 전하](https://wongyu-shin.github.io/neo-nixietube/gallium/ratio/)에서 신호가 0일 때 가능한 초기 밀도 상한을 구한다. 측정용 교류가 만드는 전하도 따로 계산한다. 한 부호로 고르게 대전되고 시간에 따른 감소를 아는 경우의 추정이다. |
| 방울이 떨어진 자리를 얼마나 정밀하게 따라갈 수 있나 | [유리 옆면으로 빛을 넣는 방식](https://wongyu-shin.github.io/neo-nixietube/gallium/edge/)에서 산화막과 미세한 틈이 만드는 오차를 구한다. [집광과 노출 시간](https://wongyu-shin.github.io/neo-nixietube/gallium/focus/)을 바꿔 전하를 판별하는 데 필요한 빛의 양을 확인할 수 있다. 설계 검토용 계산이다. |
| 유리에 전극을 입히지 않고 읽을 수 있나 | [두 장의 외부 기판](https://wongyu-shin.github.io/neo-nixietube/gallium/board/)에서는 출발 간격을 좁히고, 마른 유리 바깥의 공기층과 휨까지 따진다. 종이 모형, 기판 두 안과 위치 기록의 신호 하한을 제공한다. 실제 재료의 대전량과 계측 오차는 실험으로 확인해야 한다. |
| 처음부터 작았나, 나중에 소실됐나 | [한 면](https://wongyu-shin.github.io/neo-nixietube/gallium/pulse/)과 [두 면](https://wongyu-shin.github.io/neo-nixietube/gallium/relay/)에서 방전 중 전하가 움직이는 양을 계산했다. [외부 전극과 광 신호](https://wongyu-shin.github.io/neo-nixietube/gallium/induction/)를 동시에 읽을 때 필요한 감도를 검토한다. |
| 실제로 보이나 | [시야별 입사량](https://wongyu-shin.github.io/neo-nixietube/gallium/flash/)을 [자외선 변환](https://wongyu-shin.github.io/neo-nixietube/gallium/uv/)과 [광학 통로](https://wongyu-shin.github.io/neo-nixietube/gallium/guide/)로 보완할 조건을 따졌다. 노출을 높인 장면은 실내 밝기의 증거가 아니다. |

## 로컬에서 시작하기

```sh
cd web
npm ci
npm run dev -- --hostname 127.0.0.1 --port 4176
```

[홈](http://127.0.0.1:4176/)에서 숫자와 조명을 바꿔 본다. [평면판](http://127.0.0.1:4176/planar/)과 [액체 금속](http://127.0.0.1:4176/gallium/)이 주 경로다. [적층형](http://127.0.0.1:4176/nixie/)과 [고체 구리](http://127.0.0.1:4176/barometric/)는 비교군이다. [실험실](http://127.0.0.1:4176/lab/)에 예산, 인쇄 도안, micro:bit 코드, 기기 안에서 처리하는 영상 분석기와 CSV 기록지가 있다.

가정 시험 예산은 PC와 촬영 기기를 보유했다고 가정해 우선 50,000원으로 잡았다. 예비비 15%를 포함한 P0 기포 실험 15,433원, P1 물방울 17,020원, P2 프리즘 49,795원은 각각 따로 시작할 때의 예시다. P1→P2 순서로 프리즘을 두 번 주문하면 54,855원이 된다. 부품과 배송비는 [실행 계획](http://127.0.0.1:4176/action-plan/#budget)에서 바꿀 수 있다. 금속 가공·합금·기체·밀봉 견적은 포함하지 않는다. P10은 종이와 필름 판독부터, 실제 합금은 [기관 검토 의뢰](web/public/lab/metal-protocol.txt)부터 시작한다.

## 이전 적층형과 고체 구리 비교군을 다시 본 결과

| 항목 | 결과와 한계 |
|---|---|
| 기존 비용과 압력 | 당시 설명의 185,000원과 달리 [CAD 명세](cad/path-2-room-temp/bom.yaml)의 수량별 합계는 217,500원이다. 대기압에서 열어 둔 출구로 가스를 바꿔도 15 Torr가 되지 않는다. |
| 점화 | 이전 최소점 함수의 네온 90.96 V와 같은 위치의 표 보간 169.77 V가 달랐다. 표의 로그 스플라인에서 직접 구한 최소는 169.51 V다. 실제 네온 관의 보편적 한계로 해석할 수 없다. |
| 검증 | 1.79%는 내부 표 복원 오차다. [외부 아르곤 연구 그림 4](https://arxiv.org/pdf/2511.23108v1#page=8)의 8점을 읽은 평균 절대 백분율 차이는 약 17.3%다. 전극 형상과 자료의 한계는 [검토 문서](web/app/review/page.tsx)에 있다. |
| R1과 R2 | 기존 배선 6쌍의 충돌과 떨어진 탭을 수정했다. STEP 재검사 최소 간격은 전면 양극 R1 0.895 mm, 분할 양극 R2 0.822 mm다. 2차원 정전 결합의 최소/최대 비는 0.242에서 0.672로 개선됐다. 이 비율은 점화 전압이 아니다. |
| R3와 R4 | [R3](web/public/lab/r3.svg)는 평면 도안이다. [R4](web/public/lab/electrodes-r4.step)는 망 폭과 탭을 바꾼 전극이다. 내벽 여유 1.098 mm, 전극 간격 0.822 mm다. 원통의 굴절을 넣은 일곱 시야각 중 최소 노출률은 +7.5°에서 8의 24.1%다. |
| 망 비교 | 25개 각도로 확대하면 가장 가린 숫자가 −16.875°의 1로 바뀐다. [기본 망과 가로살 축소 망](web/public/lab/r4-ac.svg)의 최솟값은 17.5%와 20.2%다. [R4C](web/public/lab/electrodes-r4c.step)의 강성과 점화는 미검증이다. |
| 무수은 조명 | 구리 한 알의 중력 에너지와 외부 대전 셀의 정전 에너지를 각각 계산한다. 일반 조명, 순간 섬광, USB 잔광 시험의 전원을 구분한다. 밝기와 무수은 공정은 실물 검증 전이다. |

외부 USB 입력, 점화 전압, 유지 전압은 각기 다른 측정량이다. 제안한 1차 목표는 미점화 없이 가장 불리한 숫자의 점화 전압 95백분위를 기준보다 15% 낮추는 것이다. 120 V 이하와 승압 없는 24 V 이하는 별도 도전 목표다. 초기 기록은 웹의 /archive, NOTES.md, predict/, scenario/, reason/, harness/, loops/에 보존했다. 4월 문서에 남아 있는 자택 제작, 원가, 효율, 장기 점등 권고는 현행 기준에서 제외한다.

## 계산과 렌더링 재현

[REPRODUCE.md](REPRODUCE.md)에 의존성, 실행 순서, 물리적 가정과 각 산출물의 범위를 정리했다. 연구 코드 묶음은 `python3 scripts/research_bundle.py`로 갱신한다.

## 검증 및 정적 배포본

```sh
python3 -m pytest tests -q
cd web
./node_modules/.bin/vitest run
./node_modules/.bin/tsc --noEmit
npm run build
python3 -m http.server 4177 --bind 127.0.0.1 --directory out
```

기존 GitHub Pages 구성으로 빌드하려면 마지막 빌드 단계에 `NEXT_PUBLIC_BASE_PATH=/neo-nixietube`를 설정한다. 위 로컬 명령은 기본 경로를 사용한다. 웹에서는 서버로 실험 영상을 보내지 않는다. 저장 방식은 시험마다 다르다. 기포 관찰 기록은 해당 탭의 메모리에만 남으므로 탭을 닫기 전에 CSV로 내보낸다.

새 장면의 작업실 조명과 목재는 Poly Haven의 [Artist Workshop](https://polyhaven.com/a/artist_workshop)과 [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) CC0 자료를 사용했다. 렌더링에 쓴 그 밖의 카메라·재료·가정은 [재현 문서](REPRODUCE.md)에서 확인한다.

프로젝트 코드는 [MIT](LICENSE), 동봉한 Pretendard는 [SIL OFL](web/public/fonts/LICENSE.txt) 라이선스를 따른다.
