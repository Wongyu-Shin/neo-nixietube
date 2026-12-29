# 도면과 전산 실험 재현

웹 계산기는 [저장된 결과](../web/workshop/app/data/)를 씁니다. 아래 명령은 그 결과와 [도면·원자료](../web/workshop/public/plans/)를 다시 생성합니다. 시험 장치나 전원에 연결할 필요가 없습니다.

## 준비

저장소 루트에서 실행합니다. 재생성할 때 같은 이름의 표와 도면을 덮어쓰므로 비교할 때는 별도 복제본에서 실행합니다. Python 3.13, C++17 컴파일러, [과학 계산 패키지](requirements.txt)를 사용했습니다. Gmsh와 OpenCascade의 동적 라이브러리도 로드할 수 있어야 합니다. 그림과 영상 생성에는 Blender 5.0, Poppler의 `pdftoppm`, FFmpeg가 필요합니다. 유리 접촉 시험의 추가 도구는 아래에 적었습니다.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r workshop/requirements.txt
export OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
D="$(mktemp -d)"
python -m unittest discover -s workshop/tests -v
```

단위는 도면에서 mm, 솔버 내부에서 명시한 SI 단위, 교류 입력에서 실효값입니다. CSV 첫 행에 각 열의 단위를 기록했습니다. 코드 내의 수치 검사를 유지하려면 Python의 `-O` 옵션을 끕니다.

## 적층 전극과 점 배열

```sh
python -m workshop.reproduce geometry "$D"
```

1. [choose.py](choose.py)와 [sight.cpp](sight.cpp)가 숫자 폭·높이·기울기와 순서를 탐색합니다. [compare.py](compare.py)는 다른 각도 간격으로 남은 길이를 다시 셉니다. [design.py](design.py)의 원호와 접선이 모든 도면의 기준입니다.
2. [cell.py](cell.py)는 단자까지 굽힌 형태로 10장 순서를 확인합니다. 좌우 ±12°, 상하 ±6°를 0.5°씩 평가합니다. [triple.py](triple.py)는 9와 6 앞에 넣을 후보를 비교합니다. [crown.py](crown.py)는 앞뒤 테두리까지 포함합니다. [dotgrid.py](dotgrid.py)는 8 × 8 교차점을 만듭니다.
3. STEP를 다시 불러와 솔리드 수·부피·중심을 원본과 대조합니다. 모든 쌍의 경계 상자를 비교하고 겹칠 수 있는 쌍은 교집합 부피를 계산합니다. `boxCandidates`는 이 추가 검사의 수입니다. 선간 최단 거리는 별도 CSV에 있습니다.
4. [push.py](push.py)는 핀과 누름봉의 이동 범위를 확인합니다. [caliper.py](caliper.py)는 직각 시험편이 0~8° 펴졌다고 가정해 0.5°마다 핀 위치를 다시 구합니다. 재료와 굽힘 반경이 달라지면 시험편을 다시 잽니다.

## 네온 전자 충돌

```sh
SRC="$(python -c 'import json; print(json.load(open("scripts/sources.json"))["nx-gassource.txt"])')"
curl -fLsS "$SRC" -o "$D/nx-gassource.txt"
python -m workshop.reproduce gas "$D"
```

[PyGasMix 고정 버전](https://github.com/UTA-NURES/PyGasMix/tree/5f056fe099fba1c25ba22d2aa8f88a93992c0231)의 텍스트를 [해시와 대조](../sim/neon_data.py)하고 숫자만 읽습니다. [laplace.cpp](laplace.cpp)의 전위에 [전자 충돌 계산](../sim/avalanche.cpp)을 적용합니다. 입력 자료와 중간 행렬은 임시 폴더에 둡니다. 수 시간 걸릴 수 있습니다. 같은 입력에서 중단하면 같은 폴더로 재개할 수 있습니다. 형상·가스·시드·코드를 바꾸면 새 폴더를 사용합니다.

[response.py](response.py)가 음극을 길이별로 나누고 각 출발 구간에서 돌아온 전하를 도착 구간별로 셉니다. [frame.py](frame.py)에서 테두리 유무를 바꿀 때 열 숫자의 실제 좌표와 격자 위치를 고정합니다. [gasreport.py](gasreport.py)가 422조건과 460조건을 나누어 내보냅니다.

- `neon-kernel.csv`와 `guard-kernel.csv`의 한 행은 한 출발 구간입니다. 각 열을 그 행의 전자 수로 나누면 전하 복귀 행렬 K가 됩니다. 최대 고유값 크기 ρ와 가정한 2차 전자 방출 계수 γ의 곱이 1에 도달하는지 봅니다.
- `neon-map.bin`은 `neon.json`의 main 순서대로 가로 64 × 세로 80칸을 묶은 168개 화면입니다. 각 칸은 리틀엔디언 16비트 부호 없는 정수로 기록한 직접 들뜸 수입니다. 각 화면의 합계를 계산 기록과 대조합니다.
- 결정에 필요한 실측값은 같은 표면에서의 방전 시작·소멸 전압, 전류, 구간별 발광과 비선택 숫자 잔광입니다. 초기 전자 계산에는 실제 발광 상태에서 생기는 공간전하 피드백을 넣지 않았습니다. [검증 순서](https://wongyu-shin.github.io/neo-nixietube/nixie/gas/)를 따릅니다.

## 맨유리와 갈륨 합금

[재료 시험](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/)과 [전하 상자](https://wongyu-shin.github.io/neo-nixietube/fountain/contact/pail/)의 파일을 만듭니다. 위의 임시 폴더 `D`를 씁니다. Poppler의 `pdfimages`와 [ngspice](https://ngspice.sourceforge.io/) 47을 실행할 수 있어야 합니다. ngspice가 PATH 밖에 있다면 환경 변수 `NGSPICE`에 실행 파일의 절대 경로를 지정합니다.

```sh
curl -fLsS https://pmc-oa-opendata.s3.amazonaws.com/PMC13509053.1/SMLL-22-e74609-s001.pdf -o "$D/S5.pdf"
curl -fLsS https://pmc-oa-opendata.s3.amazonaws.com/PMC12749640.1/41467_2025_66383_MOESM10_ESM.xlsx -o "$D/angles.xlsx"
python -m workshop.reproduce contact "$D"
```

- [releasetraces.py](releasetraces.py)는 두 파일의 SHA-256을 대조하고, [Kim 등](https://pmc.ncbi.nlm.nih.gov/articles/PMC13509053/)의 그림 S5 중간 경로에서 밝기 차를, [Jung 등](https://www.nature.com/articles/s41467-025-66383-7)의 보충 그림 1에서 속도별 분리 결과를 읽습니다. 사진의 명암은 산화막 두께나 대전량으로 환산하지 않습니다.
- [icepail.py](icepail.py)는 소다석회 슬라이드에 한 부호의 전하가 남는다고 가정하고 열린 입구의 영향을 계산합니다. [pailcircuit.py](pailcircuit.py)는 [회로](../web/workshop/public/plans/pail.cir)의 교정과 시료 조건을 바꿔 과도 응답을 비교합니다. [pailprint.py](pailprint.py)가 상자 도안과 배선 기록지를 만듭니다. [contactprint.py](contactprint.py)가 만드는 [세 쌍 기록지](../web/workshop/public/plans/contact-pairs.pdf) 한 장은 새 유리 여섯 장에 해당합니다. 첫 재료 후보는 갈륨·인듐 합금입니다.
- 두 채널 모형은 갈륨·인듐·주석 1 g과 무코팅 붕규산 원판을 가정합니다. [contactpath.py](contactpath.py)가 유리 간격에 따른 정적 형상을 계산하고, [interface.py](interface.py)와 [contactforce.py](contactforce.py)가 전극 신호와 인력, 질소 방전 조건을 구합니다. [contactsignal.py](contactsignal.py)는 계측기 연습용 전압을 합성합니다. 이 파일로 실제 재료의 대전량이나 빛을 입증할 수 없습니다.

장면만 다시 만들 때는 계산 후 Blender 5.0.1로 아래 두 명령을 실행합니다. `render`에는 `--blender`로 실행 파일을 지정할 수 있습니다. [원판과 합금](setcoupon.py), [두 겹 상자](setpail.py)의 정지 화면과 회전용 모델을 같은 형상에서 내보냅니다.

```sh
python -m workshop.media render "$D" --only coupon pail
python -m workshop.media publish "$D" --only coupon pail
```

## 세로 원통과 받침

아래 구동 연구는 보류했습니다. 재료와 빛을 확인하는 첫 시험에는 구동부가 필요 없습니다.

```sh
python -m workshop.reproduce column "$D"
python -m workshop.reproduce flow "$D"
python -m workshop.reproduce optics "$D"
python -m workshop.reproduce waves "$D"
python -m workshop.reproduce beat "$D"
python -m workshop.reproduce swing "$D"
```

| 계산 | 대조할 결과 |
| --- | --- |
| [회전 자기장](swirl.py)과 [전력](winding.py) | 구형 도체의 해석해, 직교 좌표의 코일 적분, 유도 전류 보존, 입력 유효전력과 구리 손실·금속 발열·기계적 일의 합 |
| [회전](column.py)과 [자유 표면](meniscus.py) | [폐쇄 용기의 실험값](https://www.mdpi.com/2075-4701/14/3/368#tab2) 중 5점으로 마찰을 맞추고 8점으로 비교합니다. 자유 표면에는 별도 접촉각과 부피 보존 조건을 적용합니다. `cycles.csv`에 벽과 중앙의 높이가 따로 나옵니다. |
| [힘의 분포](transfer.py)와 [회전 전달](circulate.py) | 전류가 만드는 자기장을 구한 뒤 전체 토크와 칸마다 구한 토크 합을 비교합니다. [보존식](current.cpp)은 각운동량을 면을 통해 교환하고 압력으로 속도의 발산을 제거합니다. [표 3의 지름 2 mm 측정 구멍](https://www.mdpi.com/2075-4701/14/3/368#tab3) 위치를 반영한 24초 계산값과 측정값이 `drive-pressure.csv`에 있습니다. |
| [유리의 전하](charge.py) | 물러난 벽에 +Q, 외부와 절연된 금속에 −Q를 둡니다. 장 에너지와 전하에서 계산한 에너지를 대조합니다. 이 입력은 측정할 대상입니다. |
| [반사광](ribbon.py)과 [정렬](optcheck.py) | 24 Hz의 216개 액면에서 시점당 광선 262,144개를 보냅니다. 축을 지나는 광선은 별도 굴절식과 비교합니다. 빛의 중심 좌표와 수광량은 `optics.csv`에 있습니다. |
| [표면파](ripple.py)와 [접촉선](release.py) | 평평한 원통의 베셀 함수 해, 물 실험의 공진주파수, 에너지 보존을 대조합니다. `oscillation-grid.csv`로 공간·시간 분할의 영향을 봅니다. |
| [교류 두 주파수](induction.py)와 [높이 비교](pulsecheck.py) | [권선 배치](bandsearch.py)를 비교한 다음 합금의 전자기장과 물결을 계산합니다. `band-surface.csv`의 높이는 유리 안쪽 바닥 기준입니다. 높이를 올려도 같은 앰플을 유지하므로 계산에서는 코일 높이를 내립니다. |
| [종이 원통](pod.py) | 무전원 받침 3종을 STEP으로 내보내고 다시 읽어 부품 사이 간섭을 확인합니다. STL은 종이의 위치만 잡습니다. [외관 렌더링](setmock.py)은 A4 도면의 세 영역을 표면 위로 감습니다. |
| [구리 진자](pendulum.py)와 [지지대](stand.py) | 85회 코일과 20회 고리의 상호 인덕턴스와 기울기를 양쪽에서 구합니다. 483개 거리·권선 조합과 30개 주기 평균 계산, 양쪽 네 간격의 부품 여유, A4 두 장과 3D 출력용 STL 5개를 만듭니다. |
| [시험대](cradle.py)와 [구리 고리](witness.py) | 기본 조립체 153쌍과 높인 조립체 253쌍, 8종 STL과 STEP를 검사합니다. `loop-height.csv`로 네 높이에서 초기 토크와 0.2초 뒤 각도를 비교합니다. 이 시험대에는 진공 부품이 없습니다. |

[한 코일 검증](tests/test_induction.py)에서 구형 도체의 해석해, 누적합을 사용한 권선 비교와 개별 권선 계산, 일과 손실의 차이, 마지막 주기 단면을 대조합니다. `band-motion.csv`의 `wall_all_mm`는 시작부터 조사한 범위이고 `wall_range_final12_mm`는 마지막 12주기의 범위입니다. `beat` 장면 번호는 원판 수 × 60에 마지막 주기의 0~59번 표본을 더합니다.

[진자 시험](https://wongyu-shin.github.io/neo-nixietube/fountain/swing/)에서는 [스케치](../web/workshop/public/plans/SpinLoop.ino)의 32칸 신호와 표시등, 종료 시각을 사용합니다. [브라우저](../web/workshop/app/fountain/swing/circuit.ts)는 스위칭마다 운동에 따른 유도전압과 이동을 함께 적분합니다. [검사](../web/workshop/tests/swing.test.ts)는 이를 고정 위치별 주기 해로 계산한 위치와 대조합니다. 0.2초에 읽는 위치와 정지 뒤 되돌아올 수 있는 폭은 따로 계산합니다. [촬영 예시](setswing.py)의 0.384 mm는 사진 판독을 검사하기 위해 지정한 이동량입니다.

[유동 재계산](flowreport.py)은 별도 단계이며 수십 분 이상 걸릴 수 있습니다. 바닥에서 16 mm 이상인 영역을 기준으로 `drive-height.csv`와 `drive-slices.csv`에서 정지·곡면별 토크와 열을, `drive-time.csv`와 `drive-transport.csv`에서 두 번째 구동 때의 속도와 각운동량을 읽습니다. 3초 구동과 6초 정지를 두 번 반복합니다. 높이별 유동 계산은 수평 윗면을 고정합니다. 폐쇄 용기의 압력 오차가 해상도와 벽 처리에 따라 달라지므로 이 속도에 곧바로 자유 표면 계산을 적용하지 않습니다.

전자기장·파동·광학의 대조는 계산 방법을 검사합니다. 실제 합금의 산화막, 접촉각, 마찰, 전하의 부호와 크기, 반복 후 잔류물과 용기 안전은 별도 검증 항목입니다. [용기 검증](https://wongyu-shin.github.io/neo-nixietube/fountain/light/#qc)에 필요한 제조사 문서와 중단 조건을 적었습니다.

## 유리벽의 접촉선과 기체

먼저 위의 `column`을 실행하거나 저장소의 `column.json`을 그대로 둡니다. 물을 이용하는 촬영 시험과 기체 계산은 별개입니다.

```sh
python -m workshop.reproduce wall "$D"
SRC="$(python -c 'import json; print(json.load(open("scripts/sources.json"))["nx-gassource.txt"])')"
curl -fLsS "$SRC" -o "$D/nx-gassource.txt"
curl -fLsS "${SRC%/*}/HELIUM4.pyx" -o "$D/he-ref.txt"
GAS_WORKERS=4 python -m workshop.reproduce helium "$D"
```

- [광학 모형](wallray.py)은 카메라에서 출발해 원통의 두 면과 광원을 지나는 경로를 역으로 구합니다. 두 편광 방향의 전기장을 추적합니다. [대조 실험](wallstudy.py)에서 광원 각도와 실제 내경을 바꾸고 물과 공기의 밝기만으로 판독할 위치를 고릅니다. [시험 도안](wallplan.py)은 `wall-1.pdf`부터 `wall-3.pdf`까지 만듭니다. `scope.json`은 [광학 장면](setscope.py)의 입력입니다.
- [광선 검사](tests/test_wall.py)는 입사각으로 구한 광원 위치, 에너지 보존, 전반사 경계의 박막 해를 비교합니다. [웹 판독](../web/workshop/tests/wall.test.ts)은 수면 이동 2장과 카메라 이동 1장을 같은 기준 사진과 대조합니다. 사진의 밝기 차이만으로 금속의 전기 접촉을 판정할 수 없습니다.
- `helium`은 헬륨과 네온 두 기체를 모두 계산합니다. [입력 검사](helium.py)는 고정된 두 파일의 해시를 대조하고 수치만 추출합니다. [전기력이 당긴 액면](electricpull.py)과 당기기 전 액면에서 [초기 전자와 이온](heflight.cpp)을 추적합니다. [조건표](hestudy.py)의 88조건을 312묶음으로 저장합니다. 지연이 길면 같은 코드와 입력으로 같은 임시 폴더에서 재개합니다.
- `he-cases.csv`는 조건별 결과, `he-events.csv`는 에너지와 충돌 기록, `he-return.csv`는 구간별 양전하의 귀환 표입니다. `he-births.bin`에는 기본 조건 48개의 이온화 위치를 각 96 × 96칸의 리틀엔디언 32비트 부호 없는 정수로 기록합니다. `helium.json`의 `frame`이 음수면 지도가 없습니다. [회귀 검사](tests/test_helium.py)가 표에서 고윳값을 다시 구하고 지도의 합계를 대조합니다.
- [평행판 비교](heflat.py)에서는 단위 길이당 전자 증폭을 문헌 실측값과 비교합니다. [기체 손실](hepressure.py)은 원통 옆벽 안의 확산을 풉니다. [전하 판독 오차](pickup.py)는 전극 위치를 어긋나게 한 뒤 원래 교정값으로 표면 전하를 다시 구합니다. [검사 기록지](glasscheck.py)는 용기 사양과 접촉선·전하·빛을 각각 기록하는 양식입니다.

## 유리 아래 네 코일과 대기 중 고리

```sh
python -m workshop.reproduce vessel "$D"
```

- [평판의 젖음](sessile.py)은 접촉각과 부피에 맞는 정점 곡률을 찾습니다. [바닥 코일](under.py)과 [막대의 자화](poles.py), [금속 전류의 되먹임](polereaction.py)을 구분합니다. [선별](poleseek.py)은 심 2종에 선 지름과 권선 수를 바꾼 176종을 비교합니다. 8 mm에서 전압·전류·발열을 제한해 주파수를 하나씩 고릅니다. [최종 표](poleresult.py)는 짧은 심과 64회, 1.8 kHz, 3 A를 다시 풉니다. 이 입력은 수치 비교 전용입니다.
- [압력 비교](poleflow.py)는 평면을 통과하는 유동을 막은 상태의 압력을 [접촉선 계산](meniscus.py)에 넣습니다. 3거리 × 6격자 × 3점도에는 공통 벽 마찰식을, 별도 9조건에는 선형 점성만 씁니다. 내부 계산은 SI 단위, `rod-trace.csv`의 위치는 mm, 압력은 Pa입니다. `rod-scan.csv`는 교류 실효값 1 A당 mT로, Bx·Bz는 동상, By는 직교 성분입니다. `baseplate.json`의 단면 표본은 시간, 각속도, 압력 차, 벽 각도, 반지름 좌표별 높이 순서입니다.
- [대기 중 구리 고리](poleprobe.py)는 두 코일 쌍과 고리의 결합 행렬, 펄스별 전류와 토크를 구합니다. `rod-coast.csv`의 384조건을 [브라우저의 수치 적분](../web/workshop/app/fountain/poles/coast.ts)과 대조합니다. [권선 틀과 지지대](poleparts.py)에서는 STEP를 다시 읽고 STL이 닫혔는지 확인합니다. [A4 검사 도안](poleplan.py)과 [장면](setrod.py)은 같은 위치와 간격을 씁니다.
- [검사](tests/test_poles.py)는 중력이 없을 때의 구면 해, 힘의 평형, 도선의 직교좌표 적분, 표면 자하의 순합과 자속, 전달 행렬과 자기장 도함수, 실제 펄스에 대한 전력 수지를 비교합니다. 실물에 연결하는 단계는 포함하지 않습니다.

## 바닥에서 좌우로 밀기

```sh
python -m workshop.reproduce rock "$D"
```

이 단계는 위의 회전 계산과 같은 형상의 코일을 사용하되 한 개의 전류 방향을 바꿉니다. 원통 안지름 26 mm, 20 g, 기준 거리 5 mm입니다. 합금과 구리 고리에 같은 전류나 파형을 적용하지 않습니다.

1. [합금의 기본 진동](rock.py)은 원주 방향 코사인 성분마다 중력과 표면장력, 속도에 따른 에너지로 정합니다. [벽의 국소 부착](rim.py)은 원주의 각 구간에서 작용할 수 있는 힘을 제한합니다. [시간 적분](rimstick.cpp)은 그 한계에서만 미끄러지도록 하고, 변화한 겉넓이와 손실을 매 순간 검사합니다.
2. [구동](modulate.py)은 1,900 Hz 주위에서 각 주파수의 유도 전류와 자기장을 별도로 계산합니다. 두 벡터의 곱에서 느리게 변하는 힘을 구합니다. [수평 힘 검산](rockcheck.py)은 코일과 심에서만 생긴 장을 직접 합산해 전체 힘과 대조합니다. [비교 실험](rockstudy.py)은 구동 방식, 간격, 진동수, 안지름, 질량, 감쇠와 벽 조건을 바꿉니다. `rock-drive.csv`와 `rock-tuning.csv`가 3·5·8·12 mm의 자료를 나누어 담습니다.
3. `rock-surface.f32`는 리틀엔디언 32비트 실수 96 × 32 × 121개입니다. 장면, 코사인 차수, 반지름 순서입니다. 반지름은 0~13 mm입니다. 높이는 안쪽 바닥 기준 mm이며 첫 성분에 정지 높이를 포함했습니다. [3D 뷰어의 합산식](../web/workshop/app/fountain/rock/mesh.ts)과 [Cycles의 장면](setrock.py)이 이 파일을 함께 읽습니다. 벽의 32구간은 반대쪽 절반을 거울 대칭으로 처리합니다. 96개 장면은 마지막 두 주기를 48장씩 뽑은 것이고 최대 이동 폭은 한 주기당 480단계에서 구합니다.
4. [5 V 고리](lateral.py)는 옆으로 미는 힘과 상단 고정점에 대한 기울기의 영향을 계산합니다. `lateral.csv`의 120조건을 [두 운동의 해석식](../web/workshop/app/fountain/poles/travel.ts)으로 재검사합니다. [A4 표식과 기록지](sideprint.py)를 사용합니다. [회귀 시험](tests/test_rock.py)은 수평면 해석식과 물의 측정값, 전류로 구한 힘, 에너지 수지와 96개 장면의 부피를 검사합니다.

## 둘레를 한 바퀴 도는 물결

```sh
python -m workshop.reproduce orbit "$D"
python -m unittest workshop.tests.test_orbit -v
```

[세로 원통의 물결](https://wongyu-shin.github.io/neo-nixietube/fountain/orbit/)은 바닥 코일 네 개에 서로 다른 전류를 흘린 경우입니다. 구리 고리 시험의 5 V 스케치로 이 전류를 만들 수 없습니다. 이 단계는 외부 전원 없이 실행하는 수치 실험입니다.

1. [세 주파수의 유도력](orbit.py)은 주파수별로 금속의 전류와 자기장을 풀고 느린 힘과 평균 힘을 구합니다. [검산](orbitcheck.py)은 각도와 시간 좌표에서 직접 두 벡터의 외적을 구합니다. 코일 순서를 뒤집은 결과 및 동쪽 전류만 10% 줄인 결과도 검사합니다.
2. [조건 비교](orbitstudy.py)의 `orbit-scan.csv`는 23곳에서 161개 조건을, `orbit-grid.csv`는 같은 구동의 격자 7단계를, `orbit-refined.csv`는 63곳에서 주기당 480단계로 다시 푼 8가지 변형을 담습니다. 최소 이동 폭은 마지막 두 주기 각각에서 구간별 높이의 최댓값과 최솟값 차이를 구해 가장 작은 값을 택합니다. 지나간 면적은 두 주기를 합친 구간별 이동 폭에 각 구간의 원호 길이를 곱해 더합니다.
3. `orbit-surface.f32`의 리틀엔디언 32비트 실수 96 × 63 × 121개를 장면, 각도 성분, 반지름 순으로 읽습니다. 정지 높이를 포함한 평균, 코사인 1~31차, 사인 1~31차 순입니다. 안쪽 바닥으로부터 mm 단위이며 위에서 보아 동쪽이 0°, 북쪽이 90°입니다. [영상](setrock.py)과 [웹 3D](../web/workshop/app/fountain/rock/mesh.ts)가 함께 씁니다. `orbit-wall.csv`의 각도는 구간 중앙입니다.
4. [전기장](quadrant.py)은 마른 유리와 합금에 반대 부호의 전하를 둡니다. 기준은 면적 1 mm²당 1 pC입니다. 다시 젖은 곳은 지우고 마른 층은 지나는 시간에 따라 줄입니다. [전극의 영향](orbitfield.py)은 외부 전극을 단 경우와 뗀 경우를 비교합니다. [기존 전하 대조](tworows.py)는 움직이지 않는 전하와 혼합한 경우까지 넣어 네 채널의 차이와 두 주파수의 진폭을 계산합니다. [원통의 높이 기준](bandprint.py)은 빈 병에 대는 종이 도안입니다.
5. [기체 진단](orbitpaths.py)은 전기장 선별로 기체 계수의 적용 범위와 전자 증폭을 계산합니다. 이 계산은 국소적인 전기장에 관한 판정입니다. 밝기, 수명, 직전 방전이 남긴 전하를 결정하지 않습니다. [전기력의 영향](orbitpull.py)은 가정한 전하가 물결에 다시 하는 일을 주기별로 반복 계산합니다. `orbit-pull.csv`의 `work`는 저장 에너지의 변화로 얻은 힘, `pressure`는 기체 쪽 전기장만으로 표면 압력을 적분한 비교값입니다. 두 힘을 더하지 않습니다. 잔류 시간 열의 0은 누설이 없다는 뜻입니다.
6. [검사](tests/test_orbit.py)는 부피와 회전 방향, 유리에 남은 전하의 양, 전극 반응의 상호성, 전기장 에너지를 두 방향으로 섭동해서 구한 힘, 균일장 해석식과 전기장 선의 전위차를 비교합니다. [웹 검사](../web/workshop/tests/orbit.test.ts)는 GLB와 같은 좌표계에서 높이를 복원하고 네 전극의 CSV와 계산 예를 읽습니다.

## 바닥 간격, 잘 붙는 구간과 발열

```sh
python -m workshop.reproduce liner "$D"
python -m workshop.reproduce clearance "$D"
```

- [표면과 이음매](liner.py)에서 [여섯 접촉각 쌍](https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=17)은 전진각과 후퇴각 순서입니다. 26 mm 내벽에 각 쌍을 넣어 같은 구리 직류 손실과 합금 발열의 합에서 비교합니다. [시편 계산](linedata.py)의 이음매 실험은 안쪽 반지름 12.975 mm로 25 µm 두께를 반영한 경우입니다. 이음매에 해당하는 구속식 행을 배수만큼 키워 물리적 반력의 상한을 바꿉니다. 변위는 원래 행렬로 읽습니다. 한 칸의 실제 폭은 원주를 각도 구간 수로 나눈 값입니다.
- `liner-study.csv`에서 같은 조건을 찾은 뒤 `run`을 이용해 `liner-profile.csv`의 96시점 표본과 연결합니다. 시점 0은 마지막 두 바퀴의 시작입니다. 각 구간이 두 번 모두 기준 폭을 넘었는지 원래 시간 간격에서 판정합니다. `reaction_over_clean_limit`은 국소 반력을 기본 표면의 한계로 나눈 무차원 값입니다. `heading_deg`는 높이의 첫 번째 각도 성분으로 구한 방향입니다. [종이 도안](lineprint.py)과 [조립 모형](setliner.py)은 [한 치수표](linsize.py)를 씁니다.
- [구리선 손실](proximity.py)은 각 권선 중심선을 따라 나머지 선, 자화된 심과 합금에서 생기는 자기장을 구합니다. 주파수마다 같은 대칭을 갖는 네 코일의 손실을 합산합니다. 원형 구리선 반지름 a, 각주파수 ω, 비저항 ρ, 투자율 μ₀에 대해 k² = iωμ₀/ρ입니다. 외부 수직 자속밀도 실효값 B에서 가는 선의 단위 길이당 추가 손실은 저주파 극한에서 πa⁴ω²B²/(4ρ)에 수렴합니다. 실제 계산에는 베셀 함수를 사용했습니다. 길이 방향 외부 자기장의 기여는 같은 B에서 절반입니다. [대조 시험](tests/test_liner.py)에서 저주파 해와 비오·사바르 직접 적분, 대칭성과 에너지 합을 비교합니다.
- [8 mm 간격 비교](clearance.py)에서 `clearance.csv`의 `power_W`는 직류 저항과 합금에서 나는 열입니다. `projected_W`는 표피 효과와 근접 효과까지 더합니다. `adjust_current`가 1인 행에서는 후자가 `target_W`와 같도록 전류를 낮춥니다. 0이면 처음 전류를 그대로 둔 대조입니다. 전압과 VA는 조정된 전류에 원래 임피던스를 적용한 근삿값입니다. 감은 선의 굽음과 다른 선에 대한 와전류의 되먹임, 자성체 손실, 구동 회로와 열전달은 실측으로 분리해야 합니다. 치수는 전산 비교용이며 100회용 권선 틀은 배포한 64회용 부품과 다릅니다.

## 내컵이 있는 외병

```sh
python -m workshop.reproduce bottle "$D"
```

- [종이 도안](bottleprint.py)과 [원통 장면](setbottle.py)은 [같은 치수](bottlesize.py)를 씁니다. 종이 두께 0.10 mm를 빼고 외경을 둘레로 바꿉니다. 27 mm는 100 mL GL 45 병의 표준 최소 목 안지름입니다. 종이 구멍은 캡, 어깨, 나사와 고정구의 여유를 보증하지 않습니다.
- [안지름 비교](bore.py)는 지름·질량 10조합에 유리와 백운모를 각각 적용합니다. 전자기장과 유동을 매번 다시 풉니다. `bore.csv`의 `band`는 둘레 31곳에서 0.1 Hz마다 찾고 구리의 추가 교류 손실만 구간 중앙에 고정합니다. `detail`은 47곳에서 가장 유망한 속도 주변 다섯 점의 손실도 다시 계산합니다. `original`은 같은 치수에서 6.1 Hz 비교입니다. 23 mm · 16 g 조건은 심과 합금 사이를 6·8·10·12 mm로 바꾸고 8 mm에서 추가로 구동 전력과 마찰, 감쇠, 반복 길이, 분할 수를 바꿉니다.
- [발열을 낮춘 비교](retune.py)도 매번 정지 상태에서 시작합니다. `retune.csv`의 `fixed`는 4 W에서 고른 속도를 유지하고, `detail`은 그 속도와 낮은 열에서 찾은 최고점 ±0.15 Hz를 0.05 Hz 간격으로 비교합니다. `duration`은 그중 하나를 72주기까지 풀어 마지막 두 주기를 봅니다. 두 표 모두 `mean_mm`는 지점별 두 주기 전체 이동 폭의 평균, `all_min_cycle_mm`는 지점과 주기마다 따로 구한 폭의 최솟값입니다. [회귀 시험](tests/test_bottle.py)은 겹치는 조건과 에너지 수지, 젖는 면적, 종이 도안 배치를 대조합니다.
- [산소 투과](../web/workshop/app/fountain/bottle/permeation.ts)는 공기 시료의 두 기체 보관 계산과 반응성 표면의 산소 유입 계산을 분리합니다. [수치 대조](../web/workshop/tests/bottle.test.ts)는 보관 논문의 이론값과 별도 시간 적분을 검사합니다. 특정 판매 마개의 누설률이나 합금의 수명으로 변환하지 않습니다.

## USB에서 코일 두 개 읽기

Python 환경에 더해 TypeScript를 바로 읽는 Node.js 22.18 이상을 씁니다. 여기서 생성한 `probeform.json`을 아래의 두 장면 명령에 `--only probe`를 붙여 사용합니다.

```sh
python -m workshop.reproduce probe "$D"
```

- [도면](probeform.py)은 72회와 24회 권선의 여덟 배치를 검사합니다. [나선 경로](pancake.py)와 [결합 계산](spirals.py)은 세 쌍의 2층 코일을 연결한 실제 길이와 선 사이 여유, 폐곡선의 자속 결합을 계산합니다. [동심 고리 근사](mutual.py)와 차이를 확인합니다.
- [분포 전류](diffusion.py)는 선 단면마다 20개 셀을 사용합니다. 한 바퀴를 통과하는 총전류가 같도록 제한한 뒤 남는 자유도로 교류 저항과 진동 파형을 계산합니다. [파형 생성기](probereport.py)에서 이를 사용해 네 위치의 `dry-*.txt`를 만듭니다. 실제 측정 기록과 형식만 같습니다.
- [오차 시험](probetest.py)은 별도로 저항과 인덕턴스를 한 값씩 둔 [간단한 회로](ringbench.py)에 치수·부품·잡음 오차를 줍니다. [웹 판독기](../web/workshop/app/fountain/probe/estimate.ts)를 그대로 실행해 일곱 조건을 각각 160세트씩 비교합니다. `single`과 `copper`는 같은 난수로 자극만 달리합니다. `lead`와 `mimic`은 배선에서 생길 수 있는 오판을 검사하는 반례입니다.

## 100원 두 장과 고정 코일

```sh
python -m workshop.reproduce coin "$D"
```

같은 버전의 Node.js가 필요합니다. 장면은 앞 단계의 `double-spiral.csv`와 이 단계의 `probeform.json`을 함께 씁니다. 아래 두 장면 명령에 `--only coin`을 붙이세요.

- [시편 계산](coin.py)은 정지한 합금을 0, 동전 한 장부터 여섯 장까지를 1~6으로 저장합니다. 간격은 권선 외곽 윗면에서 동전 더미 또는 액체의 밑면까지입니다. 자유 진동의 변화량과 정현파 4,500 Hz 및 35,000 Hz에서의 힘·손실·단자 임피던스 변화를 따로 구합니다. [동전 검사](tests/test_coin.py)는 같은 행렬을 축소 없이 직접 풀고, 자기력을 상호 인덕턴스의 수치 미분으로도 확인합니다.
- [판독기 검사](coincases.py)는 일곱 조건에 각각 160세트를 만들고 [웹 판독기](../web/workshop/app/fountain/coin/check.ts)에 넣습니다. 손실과 주파수만으로는 원인이 결정되지 않는 반례도 함께 보관합니다. 동전 시험에서는 `coin.pdf`, `probe-spiral.pdf`의 W1, `coin-circuit.pdf`만 씁니다. `RingRead.ino`의 Q~U를 사용합니다.

## 바닥 코일 한 개와 받침

```sh
python -m workshop.reproduce sole "$D"
```

아래 장면 명령에 `--only sole`을 붙입니다. CAD와 Blender가 [같은 받침과 선 좌표](sole.py)를 쓰고, [출력 도안](soleprint.py)에서 원통을 세울 수 있습니다. 종이와 수지의 무전원 조립용이며 유리를 받치는 구조가 아닙니다.

- `sole.step`은 원환과 여섯 끝선이 있는 경량 파일입니다. 입체 15개의 쌍별 교집합 검사는 이 파일에서 합니다. `sole.stl`은 일곱 부품을 출력 방향으로 놓습니다. 막대 아래 조각과 띠의 두께는 실제 치수로 정합니다.
- [세 가닥의 경로](solewire.py)는 중심에서 변하는 층과 바깥 굽힘을 더 잘게 나눕니다. 원을 유리 이차 베지에 곡선 네 개로 만들고 선 방향으로 삼차 보간해 `sole-wound.step`에 저장합니다. 각 세부 구간의 베지에 제어점으로 중심선과 현의 최대 편차를, 두 축을 열로 둔 행렬의 최대 특잇값으로 단면 반경의 상한을 계산합니다. 세 경로의 구간 간 거리에서 둘을 양쪽에 걸쳐 뺍니다. 같은 줄에서 거리가 3 mm 이하인 이웃 구간은 제외합니다. [검사 코드](tests/test_sole.py)가 출력 파일의 선 부피를 원의 넓이와 경로 길이의 곱으로 확인합니다.
- [선분 적분](linefield.cpp)은 선분 양 끝에서 관측점으로 향하는 벡터를 사용합니다. [공간 비교](solefield.py)는 약한 장에서 동일한 막대와 전류에 대해 나선과 끝선, 완전한 원의 차이를 구합니다. 합금을 넣기 전의 기하 오차입니다. 좌표표의 막대 끝 z = 1 mm에서 위로 8 mm를 더한 곳이 계산상 합금 밑면입니다.

## 바닥 코일 한 개의 물결과 전하

```sh
python -m workshop.reproduce sole "$D"
python -m workshop.reproduce single "$D"
python -m workshop.media render "$D" --only single
python -m workshop.media publish "$D" --only single
```

수치 표만 만들려면 두 번째 명령을 실행합니다. 첫 번째 명령은 받침을 그릴 때 필요한 `$D/sole.json`을 만듭니다. 마지막 두 명령은 3D와 정지 장면, 조건당 96장의 영상 네 편을 만들고 반사광의 위치도 추적합니다.

- [후보 728개](singlescan.py)에서 구리선 굵기와 바닥의 공간으로 범위를 정합니다. [한 코일의 장과 힘](single.py)은 중심에서 10 mm 치우친 막대와 원형 도선을 사용합니다. 유도 전류와 자기장의 벡터곱을 합금 안에서 적분한 위쪽 힘은 빠른 교류 한 주기 정도로 평균낸 값입니다. [끝선까지 더한 표](singleload.py)는 6.30 m 도선과 순간 전압·전류 제한의 영향을 따로 계산합니다. 전체를 띄울 힘을 비교한 값으로 국소적인 방울 분리까지 판정할 수는 없습니다.
- [운동 조건](singleruns.py)과 [표면 좌표](singlereport.py)에서 24주기 중 끝의 두 주기를 씁니다. `single-surface.f32`의 축 순서는 조건 4개, 시간 96개, 코사인 계수 24개, 반지름 97점입니다. 자료형은 리틀 엔디언 32비트 실수입니다. 각도 θ에서 각 차수 m의 계수에 cos(mθ)를 곱해 더하면 내컵 바닥부터의 높이(mm)가 됩니다. [장면](setsingle.py)과 브라우저가 같은 자료를 읽습니다.
- [분리 사진 판독](nozzle.py)은 Yanpu Chao · Hao Yi, [FDMP 17(3), 587–595](https://doi.org/10.32604/fdmp.2021.015478), 그림 [3](https://cdn.techscience.cn/ueditor/files/fdmp/TSP_FDMP-17-3/TSP_FDMP_15478/TSP_FDMP_15478/Images/fig-3.png)과 [5](https://cdn.techscience.cn/ueditor/files/fdmp/TSP_FDMP-17-3/TSP_FDMP_15478/TSP_FDMP_15478/Images/fig-5.png)를 사용합니다. © 2021 저자, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 사진은 변경 없이 `web/workshop/public/views/chao-{3,5}.png`에 보관했습니다. 그림 5를 확대해 각 줄의 배경과 비교하는 표시선과 분석을 추가했습니다. `python -m workshop.nozzle`은 두 원본의 SHA-256을 확인하고, 9장 × 4기준의 틈 길이와 중심을 ±3픽셀 옮긴 범위를 저장합니다. 합금과 노즐을 구분하는 검사가 아니므로 기준 50에서 바늘에 생기는 가짜 틈도 보존합니다.
- [방울과 물결의 에너지](singlelift.py)는 24주기 각 시점에서 전자기력이 한 누적 일에서 벽 마찰과 감쇠 손실을 빼고, 표면·중력·운동 에너지를 더한 값과 일치하는지 확인합니다. `single-work.csv`는 주기별 최대 저장량과 순일, `single-lift.csv`는 가상의 방울과 낮아진 평형 액면을 함께 계산한 에너지 하한입니다. 과도 분사 과정은 이 두 상태의 비교로 정해지지 않습니다.
- [기체 전위차](singleq.py)는 입구가 열린 두 원통과 중성인 합금·벽 전체를 풉니다. 48개 각도에서 벽이 다시 젖으면 그곳의 전하를 지웁니다. `single-charge.csv`의 `tau_s_0_means_no_leak`에서 0은 누설을 끈다는 뜻입니다. [시간 간격 검사](singletiming.py)는 각 조건에서 전위차가 가장 컸던 표본 앞뒤로 여섯 배 촘촘한 해를 비교합니다. 기체가 이온화되기 전의 전압입니다.
- 브라우저 3D의 금속은 `single:studio:0:512:256`에서 얻은 1024 × 512 선형 HDR 환경을 공유합니다. 첫 장면의 자유 표면에서 가장 높은 점보다 0.25 mm 위, 원통 중심에서 유리와 외부 광원을 바라봅니다. 수평 중앙은 +X, 오른쪽은 +Z, 북극은 +Y입니다. 3D에서는 금속이 기울어지는 각을 매번 다시 구하고 이 환경에서 반사될 빛을 읽습니다. 카메라가 움직일 때 유리를 통과하는 모든 광선을 다시 계산하는 작업은 Cycles 영상에 한합니다.
- [반사광 판독](singlelight.py)은 첫 조건의 원본 영상에서 밝기 기준 세 개를 비교합니다. 같은 형상에서 원형 광원만 끈 12·24·36번 장면과 대조합니다. 픽셀로 측정한 반사광 이동과 mm로 계산한 접촉선 이동은 서로 다른 값입니다.

## 빈 컵의 치수와 접촉 조건

```sh
python -m workshop.reproduce gauge "$D"
python -m workshop.media render "$D" --only gauge
python -m workshop.media publish "$D" --only gauge
```

[실온의 물과 빈 컵](https://wongyu-shin.github.io/neo-nixietube/fountain/measure/)으로 몸통과 바닥을 재는 과정입니다. 수온이 같은 회차만 모읍니다. 컵에 압력을 걸거나 코일 위에 올리지 않습니다.

- [A4 눈금](gaugeprint.py)과 [3D에 두른 종이](setgauge.py)는 같은 PDF에서 가져옵니다. 100%로 인쇄하고 가로·세로 검사선을 확인합니다. [계산기](../web/workshop/app/fountain/measure/method.ts)는 각 수위와 무게에 허용한 오차 안에서 모든 회차를 지나는 직선의 기울기 범위를 구합니다. 바깥 높이와 가운데 깊이의 차이에 받침 높이를 더해 간격을 구합니다. 수위 사이에서 물과 벽의 접촉각이 달라지거나 바닥에 기포가 붙으면 지름이 다르게 나옵니다.
- [정지한 금속](contact.py)의 표면을 꼭대기부터 따라가며 반지름, 깊이, 기울기와 부피를 적분합니다. 가장 넓은 위치의 지름이 컵 안지름과 같은 경우를 찾은 뒤, 바닥까지 이어서 질량을 구합니다. [독립 검사](tests/test_gauge.py)는 그 질량을 다른 [평판 위 계산](sessile.py)에 넣어 지름을 복원합니다. 유리벽에 닿은 상태에서는 부피, 압력과 표면장력의 합, 부피에 따른 에너지 변화율을 대조합니다.
- [밑면 모서리](gauge.py)의 두 가정은 따로 봅니다. 모서리가 둥글고 합금이 틈 없이 찼을 때는 유리가 차지한 부피를 단면적으로 나눕니다. 직각 모서리에 기체가 남는 예에서는 그 압력이 위의 기체 압력과 같다고 두고 아래쪽 자유 표면을 따로 구합니다. 표의 높이 변화는 정지한 상태의 차이입니다. 그만큼 매번 벽을 적시지는 않습니다.

## 한 겹 원통과 전력

```sh
python -m workshop.reproduce sole "$D"
python -m workshop.reproduce cup "$D"
python -m workshop.media render "$D" --only cup
python -m workshop.media publish "$D" --only cup
```

[열린 컵](https://wongyu-shin.github.io/neo-nixietube/fountain/cup/)은 외병과 지지부를 빼고 원래 컵 바닥을 유지한 대조 조건입니다. 수치 표만 필요하면 두 번째 명령으로 충분합니다. 장면은 `sole.json`을 함께 사용합니다.

- [전류 파형](basepulse.py)은 3,750 Hz 주변 성분의 부호와 위상을 유지합니다. 4,096개 시점에서 얻은 최댓값에 그 사이에 가능한 변화량을 더해 전압·전류 한도를 적용합니다. 같은 순간 한도와 같은 손실 한도는 다릅니다. `cup-drive.csv`의 `matched` 세 행은 손실도 0.32 W로 제한합니다. 전체 118행에는 같은 조건의 재계산 두 쌍이 있습니다. `main`과 `near8150`, `far`와 `outer8150`은 각각 일치해야 합니다.
- `cup-surface.f32`는 두 주기 96개 시점, 코사인 계수 24개, 반지름 97점 순서의 리틀 엔디언 32비트 실수입니다. 바닥 기준 높이(mm)에 장면의 바닥 높이 5 mm를 더합니다. `cup-wall.csv`에는 대칭인 두 반원 중 한쪽 24곳을 담았습니다. [전하 계산](cupcharge.py)에서 한 주기를 48번 나눈 경우와 288번 나눈 경우를 대조합니다. 전하밀도 1 µC/m² 기준으로 전압은 밀도에 비례하고 에너지는 밀도의 제곱에 비례합니다. 시간상수 0은 누설을 끄는 표기입니다.
- [느린 교류와 고정 자석](worklimit.py)은 8.20 Hz 단일 주파수만 따로 봅니다. 절연된 고정 영역, 선형 투자율, 주기 평균에서 전류가 유체에 하는 일의 상한을 계산합니다. 코어 없이 중심에 놓은 경우에는 각 권선의 벡터 퍼텐셜을 직접 적분한 값과 대조합니다. 이 상한을 위의 빠른 교류에 적용하지 않습니다.

## 한 코일과 두 띠

```sh
python -m workshop.reproduce sole "$D"
python -m workshop.reproduce sectors "$D"
python -m workshop.media render "$D" --only sectors
python -m workshop.media publish "$D" --only sectors
```

[두 띠의 방향](https://wongyu-shin.github.io/neo-nixietube/fountain/sectors/)을 바꿔 표면이 두 방향에서 다르게 움직이는지 계산합니다. 수치 비교만 하려면 두 번째 명령을 씁니다. 장면을 만들 때는 받침과 두 겹 원통의 HDR 환경도 사용합니다. 별도의 광원 환경이 필요하면 위의 `single` 장면을 다시 만듭니다.

- [벽 조건](sectors.py)은 접촉선이 멈출 수 있는 각도 범위가 겹치는 두 재료에서 출발합니다. 띠가 한 칸의 일부만 덮으면 덮은 길이로 힘을 나눕니다. 앞뒤 한계가 다른 힘은 일정한 항과 방향에 따라 바뀌는 항으로 나누고 에너지 수지에도 양쪽을 넣습니다. [방향 검사](tests/test_sectors.py)는 재료를 통일하거나 두 띠를 거울처럼 뒤집은 결과와 비교합니다.
- [표면 좌표](sectorstudy.py)를 담은 `sectors-surface.f32`는 조건 5개, 시간 96개, 각도 계수 47개, 반지름 97점 순서입니다. 첫 항은 둘레 평균, 다음 23항은 1~23차 코사인, 마지막 23항은 같은 차수의 사인 계수입니다. 단위는 mm, 리틀 엔디언 32비트 실수입니다. `sectors-wall.csv`에서 무게중심과 둘레의 높이를 같은 시간에 대조할 수 있습니다.
- [전하 분리](sectorcharge.py)는 유리와 띠의 전하를 따로 놓아 같은 부호와 반대 부호를 비교합니다. `sectors-charge.csv`에서 시간상수 0은 누설을 끈 경우입니다. [반사광](sectorlight.py)은 계산한 무게중심을 참조해 점을 찾지 않습니다. 영상의 세 밝기 기준과 원형 광원을 끈 세 장으로 확인합니다. 영상 속 회전 방향은 가로를 오른쪽, 세로를 위로 두고 셉니다.

## 유리봉과 금속의 접촉선

종료한 설계의 재현 기록입니다. 현재 재료 실험에 유리봉을 추가하지 않습니다.

[물결 속에 유리 한 가닥](https://wongyu-shin.github.io/neo-nixietube/fountain/fiber/)은 열린 컵에 고정한 봉과 액체금속이 만나는 선을 추적합니다. 이 선이 움직이는지, 유리 밖에서 볼 수 있는지, 전하가 남았다고 가정하면 기체 속 전자가 늘 수 있는지를 차례로 계산합니다.

```sh
SRC="$(python -c 'import json; print(json.load(open("scripts/sources.json"))["nx-gassource.txt"])')"
curl -fLsS "$SRC" -o "$D/nx-gassource.txt"
curl -fLsS "${SRC%/*}/HELIUM4.pyx" -o "$D/he-ref.txt"
STEM_WORKERS=3 GAS_WORKERS=5 python -m workshop.reproduce fiber "$D"
```

입력 두 개는 [출처 목록](../scripts/sources.json)에서 지정한 네온 자료와 같은 버전의 헬륨 자료입니다. [재현 스크립트](reproduce.py)는 해시를 대조한 뒤 수치표를 읽습니다. 앞의 두 설정은 물결과 전자 계산에 쓸 병렬 작업 수입니다. 메모리가 부족하면 각각 1로 줄입니다. A4 높이 도안은 저장소의 [글꼴](../web/public/fonts/PretendardVariable.woff2)을 사용합니다.

1. [115개 조건](stemtrials.py)의 지름, 봉 위치, 구동과 바닥 간격을 `fiber-cases.csv`에 기록합니다. `a_mm`는 봉의 반지름입니다. `line_mm`를 구할 때는 봉의 둘레를 나누고 각 구간에서 최고 높이와 최저 높이의 차이를 잽니다. 마지막 두 주기 중 작은 차이를 구간마다 선택한 뒤 평균합니다. [표면 재구성](stemmesh.py)은 양쪽 경계와 부피를 유지합니다. `fiber-surface.f32`에는 대칭면 한쪽의 x, y, 이어서 96개 시점의 z가 mm 단위로 들어갑니다. `fiber-mesh.u32`에는 점 수, 안쪽과 바깥쪽 경계의 점 수, 두 경계의 점 번호와 삼각형의 세 꼭짓점 번호가 차례로 들어갑니다. 둘 다 리틀 엔디언 32비트입니다.
2. [굴절 계산](stemoptics.py)은 카메라를 네 각도로 옮기며 봉 앞면의 실제 높이와 앞쪽 금속에 가린 경계를 따로 찾습니다. `fiber-visibility.csv`의 384행을 통해 같은 한 점을 비교합니다. 아래 영상 명령은 두 시점과 네 각도의 흑백 장면에서 PNG와 WebP의 경계를 각각 찾아 예상 위치에서 한 픽셀 이내인지 검사합니다.
3. [표면이 드러난 시간](wetcharge.py)과 [전기장](stemfield.py)에서 `fiber-voltage.csv`를 만듭니다. 단위 전하밀도는 1 µC/m²이고 누설 시간 0은 누설을 끈 경우입니다. [3차원 대조](stemvolume.py)에서 봉 둘레를 평균할 때 생기는 차이를 확인합니다. [공기 중 경로](stempaths.py)는 전자가 충돌하면서 생기는 이온의 수를 추정합니다.
4. [네온·헬륨 충돌](stemgas.py)은 122개 조건을 422묶음으로 나눕니다. 같은 코드와 입력으로 다시 실행하면 같은 임시 폴더에서 끝난 묶음을 재사용합니다. [귀환 표](stemavalanche.py)에서 `fiber-flight.csv`의 `id`를 기준으로 `fiber-return.csv`와 `fiber-events.csv`를 연결합니다. `image`는 `fiber-impact.u32`의 80 × 80칸 지도 번호입니다.
5. [세대별 확률](stemchance.py)은 전자 하나가 만든 이온이 어디에 몇 개씩 돌아왔는지 묶어서 계산합니다. `fiber-chance.f32`는 지도 순서대로 이온 하나당 전자 방출 확률 0~10%를 0.1%p 간격으로 바꿔 읽습니다. 각 행은 1·4·8·16세대까지 이어질 확률, 마지막 세대의 출발 구역별 최솟값과 최댓값입니다. CSV는 네 확률에서 표본 묶음과 방출 모형을 바꿔 대조합니다. 이 값은 처음 전자가 있고 전기장이 고정됐을 때의 결과입니다. 실제로 빛이 보일 확률을 구하려면 초기 전자 발생과 방전 중 전하 소모도 측정해야 합니다.

저장된 수치표에서 [장면](setstem.py)만 다시 만들려면 다음 세 명령을 사용합니다. `sole.json`이 이미 있으면 첫 줄을 생략합니다. `fiberCheck.json`은 마지막 줄에서 생성됩니다.

```sh
python -m workshop.sole "$D"
python -m workshop.media render "$D" --only fiber
python -m workshop.media publish "$D" --only fiber
```

[계산과 도면 검사](tests/test_fiber.py), [웹에서 다시 읽는 검사](../web/workshop/tests/fiber.test.ts)를 함께 실행합니다. 영상에서 가장 낮은 위치와 높은 위치는 0부터 셌을 때 25번째와 73번째 프레임입니다.

## 장면과 영상

앞선 계산과 같은 `D`를 사용합니다. [media.py](media.py)에 장면별 해상도와 Cycles 샘플 수를 지정했습니다. Metal을 지원하지 않는 환경에서는 CPU로 렌더링할 수 있습니다.

```sh
python -m workshop.media render "$D" --blender blender
python -m workshop.media publish "$D"
```

한 종류만 다시 만들 때는 두 명령에 모두 `--only rig`처럼 같은 종류를 지정합니다. Blender가 실행 경로에 없으면 `--blender` 뒤에 실제 실행 파일 경로를 지정합니다. `NX_CPU=1`은 CPU를 강제합니다. 장면에는 저장소의 [환경광](../web/public/optics/artist_workshop_2k.hdr)과 실제 A4 도면을 사용합니다.

[studio.py](studio.py)는 mm로 만든 형상을 0.001배로 바꿉니다. 카메라 거리와 조명의 크기·출력도 함께 맞춥니다. GLB에는 부품 그룹이 들어갑니다. 진자에서는 앞쪽이 +Z, 위쪽이 +Y가 되도록 좌표를 바꾼 뒤 내보냅니다. [브라우저](../web/workshop/app/viewer.ts)가 표시할 때 광학 재질과 표면 표본의 수를 줄입니다. 회전과 반사광 영상은 초당 24개 형상을 9초 동안 보여 줍니다. 좌우 구동은 실제 약 0.308초를 4초로 늦춰 보여 줍니다. 좌우 구동 장면만 만들려면 두 명령에서 모두 `--only rock lateral`을 씁니다. 둘레를 도는 물결은 실제 약 0.323초를 4초로 늘려 보여 줍니다. 이 장면은 두 명령에 각각 `--only orbit`을 붙이면 됩니다. 닉시의 발광 폭과 색은 목표 외관이며, 유리관의 광학 장면은 외부 반사광을 사용합니다.

## 제어 코드 확인

Uno R3용으로 컴파일한 뒤 에뮬레이터로 명령 순서와 시간 제한을 검사합니다. 실물에 쓰는 명령은 포함하지 않습니다. Arduino CLI 1.6.1, AVR 코어 1.8.8, avr8js 0.21.0에서 확인했습니다.

```sh
arduino-cli core install arduino:avr@1.8.8
for sketch in SpinLoop NeoPixels RodLoop RingRead; do
  mkdir -p "$D/$sketch"
  cp "web/workshop/public/plans/$sketch.ino" "$D/$sketch/"
  arduino-cli compile --fqbn arduino:avr:uno --build-path "$D/obj-$sketch" "$D/$sketch"
done
npm install --prefix "$D" --no-save avr8js@0.21.0
NODE_PATH="$D/node_modules" node workshop/tests/avr.cjs \
  "$D/obj-SpinLoop/SpinLoop.ino.hex" "$D/obj-NeoPixels/NeoPixels.ino.hex" "$D/obj-RodLoop/RodLoop.ino.hex"
NODE_PATH="$D/node_modules" node workshop/tests/ring.cjs "$D/obj-RingRead/RingRead.ino.hex"
```

[RingRead 검사](tests/ring.cjs)는 가상 보드의 핀 방향과 변환기 요청을 추적합니다. 명령 하나에 768회 취득, 취득마다 224클록 길이의 펄스 네 개, 한 점마다 16클록씩 변하는 지연을 대조합니다. 가상 변환기에는 계산한 값을 공급합니다.

구리 고리용 코드는 A 출력 명령을 계산기와 대조합니다. 바닥 코일의 RodLoop는 기존 SpinLoop에서 파형과 중단 로직을 가져오며 4단계 설정을 받지 않도록 생성합니다. 버튼 해제·오류 핀·중단 문자·시간 초과 때 출력을 멈추는지 검사합니다. MAX7219는 실제로 전송된 행 주소와 바이트를 확인합니다. 시험대의 전류와 발열은 실측해야 합니다. [웹 측정기와 문서 검사](../web/README.md)는 배포 전에 별도로 실행합니다.
