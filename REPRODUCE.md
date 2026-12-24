# 연구 계산 재현

일반적인 웹 열람에는 Python과 Blender가 필요 없다. 이 문서는 수치와 형상을 바꾸고 다시 검증할 때 사용한다. 연구 ZIP은 이 순서를 실행할 수 있는 소스 묶음이며 홈페이지 전체를 포함하지 않는다.

## 실행 환경

macOS에서 Python 3.13, NumPy 2.4.3, SciPy 1.17.1, Pillow 12.1.1, CadQuery 2.7.0, Shapely 2.1.2로 계산했다. 도면과 경계면에는 ezdxf 1.4.3, contourpy 1.3.3, VTK 9.3.1과 Matplotlib 3.10.8을 사용했다. 아래는 별도 가상환경에 설치하는 예다. VTK는 설치한 CadQuery와 호환되는 버전을 사용한다. C++17 컴파일러의 기본 명령은 `c++`이고 `CXX`로 바꿀 수 있다. 검증한 실행 환경은 macOS이며 네이티브 모듈은 `.so`로 빌드한다.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install numpy==2.4.3 scipy==1.17.1 pillow==12.1.1 cadquery==2.7.0 trimesh==4.11.4 shapely==2.1.2 ezdxf==1.4.3 contourpy==1.3.3 matplotlib==3.10.8 gerbonara==1.6.3 pytest==9.0.2 fonttools==4.62.1 brotli==1.2.0
```

## 이번 설계만 계산하는 순서

소스 묶음을 새 폴더에 풀고 그 최상위에서 실행한다. 이미 저장된 `web/app/lab/glyphs.json`과 `strokes.json`에서 숫자 중심선과 획을 가져온다. 구형 전극이나 로컬 글꼴을 다시 만들 필요는 없다. 숫자 모양까지 바꿀 때만 아래 적층형 순서를 먼저 따른다.

```sh
work="$(mktemp -d)"
echo "$work"
python scripts/rebuild.py "$work" check
python scripts/rebuild.py "$work" sources geometry planar metal sensing sliding pressure merge prism bubble neon emission feedback patch reader bridge facing liner flex streak kinetic pulse relay recheck induction flash uv guide rings rim board edge ratio split bounce sleeve lift orbit settled oilview memory vane vane3d relax current render --preview
```

`check`는 계산식의 해석해, 대칭, 힘과 전하 보존, 오차, 파일 인터페이스와 C++ 연산을 단위 시험한다. C++17 컴파일러가 없으면 해당 검사를 건너뛴다. `--preview`는 실행할 명령을 출력할 뿐이다. 셸을 바꾸면 방금 출력한 경로를 다시 `work`로 지정한다.

계산은 아래 순서대로 필요한 단계만 선택할 수 있다. `web/app`의 수치 파일과 `web/public`의 도면·표·이미지 파일을 **같은 이름으로 갱신**한다. 원본과 비교할 때는 별도 복사본에서 실행한다. 입력, 격자, 코드가 바뀌면 새 작업 폴더에서 선행 단계부터 시작한다. 여러 단계가 이전 결과를 다시 사용한다. 가스 계산과 유체 격자, 동영상은 많은 메모리와 디스크를 쓰고 장비에 따라 수 시간이 걸린다. `--jobs 1`로 동시 계산 수를 줄일 수 있다. 이 값은 한 개 격자의 크기를 줄이지 않는다.

```sh
python scripts/rebuild.py "$work" geometry
python scripts/rebuild.py "$work" metal sensing sliding
python scripts/rebuild.py "$work" pressure --jobs 2
python scripts/rebuild.py "$work" merge
python scripts/rebuild.py "$work" bubble
python scripts/rebuild.py "$work" prism --jobs 3
python scripts/rebuild.py "$work" planar
python scripts/rebuild.py "$work" sources
python scripts/rebuild.py "$work" neon emission feedback patch reader --jobs 2
python scripts/rebuild.py "$work" bridge rings facing liner flex streak --jobs 2
python scripts/rebuild.py "$work" rim --jobs 2
python scripts/rebuild.py "$work" kinetic pulse relay recheck --jobs 2
python scripts/rebuild.py "$work" induction flash uv guide --jobs 2
```

| 단계 | 질문과 재실행 시 확인할 파일 |
| --- | --- |
| `geometry` | P10의 열 개 숫자를 한 판에서 가공해 어떤 순서로 고정할 수 있는가. `cad/folio.py`의 도안과 `cad/fixture.py`의 간섭, `sim/elastic.py`의 처짐을 비교한다. 셀·기판과 건식 막 STEP도 만든다. 작업 폴더의 `geometry`는 Blender가 쓸 좌표다. |
| `metal` | 방울에 작용하는 힘, 분리되는 면적, 두 전극의 유도 신호, 전하가 남긴 띠와 산화막 경계를 구분한다. `profiles.json`과 `metal-wake3d.csv` 및 `metal-mirror-3d.csv`를 본다. `sim/timing.py`에서 두 시간 평균의 한계를 선형계획법으로 검산해 `metal-timing.csv`를 생성한다. 재료별 대전량을 이 계산으로 확정할 수 없다. |
| `sensing` | 광학 간격을 반사율로 추정한다. `metal-porro.step`, `metal-polar-bounds.csv`, 다섯 장의 PGM은 가상의 입력을 사용한 검사다. |
| `sliding` | 이동 중 누설과 방향별 저항 차이가 남은 전하를 얼마나 바꾸는가. `metal-slide.csv`, `metal-bands-check.csv`, `metal-crosscheck.csv`로 격자와 별도 풀이를 비교한다. |
| `pressure` | 위쪽 방울이 아래쪽 마른 막을 유리에 댈 수 있는가. `metal-pressure-*.csv`에서 설계, 민감도와 전하 가정을 확인한다. `metal-squeeze.csv`와 `metal-vents.csv`는 틈이 1 µm로 좁아지는 조건을 본다. 실제 접촉은 별도 시험이다. |
| `merge` | 두 방울의 합체를 세 간격에서 풀고 면의 좌표를 만든다. `metal-fusion.csv`와 `metal-loft.csv`로 부피와 웹 형상 오차를 대조한다. 시간축은 완화 계산의 진행도다. |
| `bubble` | P0 기포를 통과하거나 반사되는 광선에 맞춰 가림판을 고른다. `prism-bubble.csv`와 A4 SVG를 대조한다. |
| `prism` | P1 물방울의 모양과 무늬를 계산하고 P2의 유체 조건 32개를 푼다. `prism-sensitivity.csv`와 `prism-check.csv`에서 무게중심과 실루엣을 모두 확인한다. 영상은 13번 해를 쓴다. |
| `planar` | P10 배선과 11개 도체의 전기장 및 기체별 증폭 범위를 구한다. `p10-capacitance.csv`와 `p10-gain.csv`에 각각 전기적 결합과 경로별 계산이 들어 있다. |
| `sources`, `neon` | 공개 입력을 `inputs`에 받고 두 C++ 모듈을 컴파일한다. `p10-lines.csv`는 원자선과 가시광 가중치의 대응표다. |
| `emission` | 외부 전자원이 있는 평면 네온 셀에서 흩어지는 전자와 여기 사건을 추적한다. `p10-events.csv`의 원래 집계와 시각화에 쓴 매끈한 발광 분포를 구분한다. |
| `feedback` | 금속 뒤 전하가 만드는 순간 전기장 속에서 기체 전리가 다음 세대의 전자를 공급할 조건을 계산한다. `metal-feedback.csv`와 `metal-partitions.csv`에서 전하 부호, 경로와 구간 수를 함께 확인한다. |
| `patch` | 짧은 대전 구역에서 멀어지는 힘과 에너지, 유리와 막 위 이동, 고정된 장에서의 전자 증폭과 이온 귀환을 다시 계산한다. `metal-patch-work.csv`, `metal-patch-moving.csv`, `metal-patch-speed.csv`, `metal-patch-gas.csv`가 나온다. |
| `reader` | 바닥 전극 세 개에서 유도 전하를 계산하고 M, H, D의 가능한 조합을 독립 선형계획법으로 검산한다. `metal-reader.csv`의 계수와 `metal-reader-{check,distance,audit}.csv`를 확인한다. `patch`의 저항층 계산이 이미 있으면 재사용한다. 독립 실행도 가능하다. |
| `bridge` | 평행한 두 유리의 간격별 방울 윤곽과 힘을 풀고 위아래가 개방된 비교 형상도 만든다. `metal-bridge.csv`와 STEP의 조립 간섭을 검사한다. |
| `rim` | 접촉선 감도와 초기 소실, 구분할 수 없는 관측, 기체 전위와 계측되지 않은 에너지의 상한을 검산한다. 외부 충돌 자료 없이 독립 실행한다. 수명별 응답을 `$work/gas/rim*`에 만들고 요약표와 세 전위 지도를 내보낸다. |
| `rings` | 두 판 사이에 고정됐다 움직이는 접촉선을 따른다. `metal-rings-matrix.csv`의 감도와 유도 용량, `metal-rings-design*.csv`의 두 유전율 비교, `metal-rings-flex.csv`의 휨을 검산한다. `metal-rings-signals.csv`의 합성 신호로 `metal-rings-clock.csv`의 구간을 다시 푼다. STEP과 DXF 4종은 기관용 치수 검토용이다. |
| `split` | `sources neon` 뒤에 두 금속과 네 전극의 유도 전하·기체·압력·접촉·계측·조립을 계산한다. `meter`도 한 번 실행한다. |
| `bounce` | 단일 충돌의 전극·궤적·계측과 관 조립을 다시 계산한다. 기체 충돌 자료와 렌더러 없이 실행할 수 있다. |
| `sleeve` | 관 바깥 전극 13가지와 10개 배치의 오차, 동심원 기판과 두 자국 판별기를 검산한다. 기체 입력은 필요 없다. |
| `lift` | `sources neon`을 실행한 폴더에서 네온 입자 추적과 유리 위 분포의 반례를 계산한다. |
| `meter` | ZIP의 `split.json`에서 50 mV 진단과 주기 끝 보정을 재현한다. 별도의 충돌 자료나 Blender가 필요 없다. |
| `ratio` | 기판 두 장의 교류 응답에서 이동 거리와 무신호의 상한을 구한다. 7,776개 시점 쌍과 1,862개 기판 조건을 다시 풀며 계산된 외부 입력 파일은 필요 없다. |
| `edge` | 커버 유리 옆면에서 들어온 빛으로 방울 가장자리를 추적한다. 광선, 다층 반사, 휨, 편광의 허용 구간, 집광과 노출 시간을 계산한다. 배포본 안의 `board` 계산표 두 개를 읽는다. |
| `board` | 외부 감지 기판의 162개 시작 조건, 161개 패턴과 446개 편차, 54개 휨 조건을 계산한다. A1·A2 제조 파일과 A1 조립 도면을 다시 만들고 독립 파서로 읽는다. 별도 입력이 필요 없다. |
| `facing` | `neon`에서 컴파일한 모듈을 사용한다. 한 면과 양면에서 양전하 총량, 유리 자국의 절댓값 합, 저장 에너지를 맞춘 비교는 서로 다르다. `metal-facing.csv`에서 확인한다. |
| `liner`, `flex` | 얇은 안판 앞뒤의 기체 증폭과 칸막이 효과를 `metal-liner.csv`, `metal-dividers-rear.csv`에서 확인한다. `flex`는 `bridge.json` 형상에 안판의 휨, 접촉각과 부피를 결합해 `metal-liner-contact.csv`에 기록한다. |
| `streak` | 작은 전도성 띠가 방울과 따로 떠 있거나 연결될 때의 전위·에너지·전자 귀환을 `metal-streak.csv`로 확인한다. |
| `kinetic` | `pulse`, `pulse_ray`, `resonance`, `guide` 네 개의 공유 라이브러리를 만든다. `neon`에서 만든 단면적 자료와 `sources`의 CIE 표도 필요하다. |
| `pulse`, `relay` | 각각 단면과 양면에서 한 전자 출발, 입자 증폭과 공간전하, 전기장과 전하 보존, 소멸까지 재계산한다. `metal-pulse-ledger.csv`, `metal-relay-ledger.csv`에서 계산 조건, 부호, 에너지 오차를 검사한다. `pulse`는 16개 발광 구간과 `pulse.bin`을 만든다. |
| `recheck` | 두 선행 단계의 초기 난수와 조건을 유지하며 전기장을 갱신해 `metal-screen-check.csv`에 18 × 800회의 대조를 기록한다. 총 도달 횟수와 출발 번호의 일치 여부를 따로 확인한다. |
| `induction` | 앞서 고른 여섯 경로를 다시 실행해 모든 시간 단계가 일치하는지 검사한다. 양쪽 0 V 경계에서의 전속과 상반 정리로 복원한 전극 전하를 `metal-induction.csv`와 대조한다. |
| `flash` | 동공에 들어오는 파장·입사각·거리별 기댓값과 10분각, 1분각 검사를 한다. `metal-flash.csv`, `metal-flash-spot.csv`와 광량 지도 `photons.bin`이 나온다. |
| `uv`, `guide` | 두 공명선에서 흡수와 재방출을 추적해 `metal-uv.csv`에 기록한다. 판과 통로를 통한 녹색 광선은 `metal-guide-route.csv`, `metal-guide-bridge.csv`에서 검산한다. 부품의 실제 변환 효율과 출구 손실은 미확정이다. |

`pulse`와 `relay`는 경로마다 입자 수에 따라 시간이 크게 달라진다. 개인용 컴퓨터에서 후속 단계를 모두 실행하면 여러 시간이 걸릴 수 있다. 메모리 부담이 크면 `--jobs 1`을 사용한다. ZIP 안의 반올림한 표는 웹 앱의 계산과 함께 열어 볼 수 있다. 원시 충돌 기록을 다시 얻으려면 빈 작업 폴더에서 선행 단계부터 실행한다. 이력 파일은 같은 계산을 재시작할 때 재사용한다. 매개변수를 바꿨다면 다른 폴더로 분리한다.

P2만 재시작할 때 `python -m sim.compare_flow "$work" --cases 13 14 --jobs 2`처럼 누락된 조건을 지정한다. 0부터 31까지 모두 있으면 `python -m sim.compare_flow "$work"`와 `python -m cad.for_render "$work/geometry" "$work/p13"`을 차례로 실행한다. 시각화 전에 `geometry`를 실행해 둔다.

### 열선과 두 행으로 선택하는 네온 표시판

압력을 견디는 용기를 포함하지 않은 내부 시험편이다. 숫자 모양부터 바꿀 경우 `geometry`의 원본 도안도 함께 변경한다. 비교 기준은 `/planar/comb`에 있다.

```sh
python scripts/rebuild.py "$work" sources filters neon
python scripts/rebuild.py "$work" comb-shape
python scripts/rebuild.py "$work" comb-screen comb-field --jobs 3
python scripts/rebuild.py "$work" comb-report
python scripts/rebuild.py "$work" comb-drive --jobs 3 --spice "$(command -v ngspice)"
NX_CPU=1 python scripts/rebuild.py "$work" render --models comb
python -m pytest tests/sim/test_comb.py -q
```

- 종이 판독표와 내부 부품만 확인할 때는 `comb-shape`만 실행한다. A4 글자 외곽선에는 ZIP에 있는 Pretendard와 FontTools, Brotli가 필요하다. 기하학적 간섭과 정면에서 보이는 개구부를 저장한다. 압력 용기, 절연과 봉입 설계는 이 STEP의 검토 대상에서 제외했다.
- `sources neon`은 충돌과 원자선 자료를 준비한다. `filters`는 `scripts/filters.json`의 표준 광원과 LEE 여섯 제품의 투과율을 내려받는다. 제품 페이지가 바뀌면 `sim/wire_filter.py`가 61개 점의 높이와 공시 투과율을 대조하는 단계에서 멈출 수 있다. 이때 원자료를 우선 비교한다.
- `comb-screen`은 첫 비탄성 충돌이나 경계까지만 따르는 137조건이다. `comb-field`는 별도 C++ 모듈로 부피 전하를 되먹이며 필라멘트, 전극과 창을 함께 푼다. 초기 시험과 독립이므로 기준 표시판만 재현할 때는 `comb-screen`을 건너뛸 수 있다. `$work/gas`의 각 `beam-*.json`에는 크기와 보존량, `.npz`에는 마지막 발광 위치와 단면이 있다. 이름의 SHA-256 앞 12자리를 16진 정수로 읽고 반복 순번을 더해 난수 시작값을 정한다. 같은 설정을 재사용하므로 소스 변경 시 새 폴더로 시작한다.
- `comb-report`는 형상과 기체 계산 양쪽이 필요하다. `p10-comb-cases*.csv`는 마지막 반복, `p10-comb-history*.csv`는 전 과정이다. 기준의 열 숫자와 저전압·격자 검토를 구별한다. `angles` 표의 cd 값은 표시 시간 50%, 창 앞의 손실을 적용하기 전이다. 본문에서는 18/20과 0.75를 곱한다. 색 필터는 선마다 투과율을 다시 곱한다. `comb.bin`과 Blender의 3차원 광원은 같은 발광 위치 자료를 사용한다.
- `comb-drive`는 전극 용량·배선·스위치 파형과 열선의 열수지, 연속 전환을 계산한다. 이 단계에는 아래의 ngspice 47 실행 파일이 필요하다. 여러 시점에서 펄스 폭과 전압을 비교하면 표본화와 반올림의 영향을 분리할 수 있다. 원본 저장소의 `web` 폴더에서 `npx vitest run comb.test`로 판독기, 값의 단위와 자료 연결도 확인한다.

### 모서리의 전하와 기체 에너지

- `sim/rim.py`는 유리·기체·도체가 만나는 모서리의 삼각형을 나눈다. `rings` 단계의 초기 소실 역산도 이 모서리를 쓴다. `metal-rim-power.csv`에서 `travel`은 접촉선이 움직인 거리가 아니라 한 시간 상수 동안 벌어진 판 간격(µm)이다. `free`는 유리에 실제로 남아 있는 모형 전하의 크기, `ring`은 원판으로 보정한 신호다.
- `metal-rim-screen.csv`의 318개 고리는 상호용량을 같은 시각에 알아낼 수 있다고 놓고 비교한다. `metal-rim-guard.csv`의 468개는 측정한 원판 값의 크기도 0.10 pC 이하여야 한다. 순전하와 양면의 전하를 함께 바꾼 두 사례의 입력과 행렬은 `rim-collision.json`에 있다. 위쪽 밀도는 음의 전하를 양수로 기록하며 단자 순서는 아래 원판·고리·보호판 다음에 위 원판·고리·보호판이다. `metal-rim-reference.csv`의 lock은 기준 원판 부근의 격자를 고정한 반경(mm)이다. 0이면 대조용으로 위치마다 다시 분할한다.
- `metal-rim-voltage.csv`의 `lower`와 `upper`는 유리 전하의 부호를 뒤집은 pC다. 전위는 금속 기준으로 V, 에너지는 pJ다. 전극을 제거해 뒷면 공간 5 mm를 더한 조건만 `rim-map-*.bin`에 저장한다. 세로는 아래에서 위로, 가로는 방울 표면부터 4 mm 바깥까지다. 각 높이에서 가로가 먼저 변하고 아래쪽 전하의 12개 수명 다음 위쪽 12개가 이어진다. 부호 있는 16비트 리틀 엔디언을 각 장의 peak/32767로 환산한다. `voltage/model.ts`가 비균일 좌표와 상하 전하의 겹침을 복원한다.
- `metal-rim-hidden.csv`는 300가지 조건에 대해 24개 간격과 부호 2가지씩 14,400행이다. `metal-rim-dual.csv`의 신호 가중치와 hidden의 밀도 가중치는 최댓값을 덮는지 확인하는 데 쓴다. `metal-rim-witness.csv`의 계단 분포 하나를 전기장에 다시 넣어 실제 계산점의 차이를 얻는다. 두 결과 사이에 주어진 제약의 최대 전위차가 있다. 접촉 위치가 변해도 각 면에서 공통의 단조 소실 곡선을 쓴다. 전극이 전하 분리를 바꾸거나 방전이 시작되면 이 식별은 성립하지 않는다. `metal-rim-refinement.csv`에는 512개 수명 경계에서 다시 푼 비교가 있다.
- `tests/sim/test_rim.py`는 면적과 전하 보존, 각도와 지수, 전기장에 저장된 에너지, 상한과 전위의 독립 재계산, 여섯 단자의 일치와 판독 경계를 검사한다. `tests/web/rim.test.ts`의 지도 검사는 `rim`으로 이진 파일을 생성한 뒤 실행한다.

### 덮개유리와 바깥 기판

- `python scripts/rebuild.py "$work" board --jobs 2`로 `sim.rim_board`와 `sim.glass_history`를 차례로 실행한다. 후자는 편차 표의 행 순서와 반지름을 대조한 다음에만 누적 면적을 저장한다. 표의 d0…d180은 현재 테두리에서 떨어진 거리(µm)별 면적 가중치(µm²)다. 1 µC/m²와 1 mm²의 곱이 1 pC이므로 이 표의 면적에는 10⁻⁶을 곱한다.
- `metal-rim-board-size.csv`는 시작 간격마다 고리를 바꾼 설계 비교다. `velocity`는 접촉선 속도와 판 속도의 비다. `metal-rim-board-variation.csv`는 고리를 고정하고 가정을 흔든다. `lower_11`은 방울 테두리가 한 시간 상수에 적어도 11 µm 움직인 조건의 보정 신호 하한이다. 마른 자국의 초기 크기 6 µC/m²는 가정이다.
- `cad.board_cam`은 제조 ZIP 두 개를 만든다. `cad.board_check`는 Gerbonara 1.6.3으로 압축 안의 구리, 보호막 개구, 문자, 외곽과 구멍을 해석한다. 연결과 간격을 확인한 결과가 `rim-board-drc.json`과 `rim-board-a2-drc.json`이다. 이 검사는 Python의 assert를 쓰므로 최적화 모드를 끈다. `cad.board_sheet`는 A4 용지 모형이다.
- `cad.board`는 A1의 도체·절연체·유리·받침 40개를 STEP으로 내보내 다시 읽는다. 780쌍의 겹침과 접촉을 확인한다. 마감층·배선·조임 압력과 글자 두께는 조립 치수에서 빠진다. 다른 설계의 CAD와 마찬가지로 내보낸 날짜나 DXF의 식별자는 재실행할 때 달라질 수 있다.
- `sources`와 `board` 다음 `NX_CPU=1 python scripts/rebuild.py "$work" render --models board`로 관찰실의 GLB와 5개 시점을 만든다. 상태 108은 간격 1.08 mm다. 단면은 중력과 표면장력으로 구하고 금과 합금의 반사율은 복소 굴절률로 그린다. 기판 색과 거칠기, 표면 미세 요철 및 조명은 예시다. 광선 추적 결과로 칩의 전기 성능을 판정하지 않는다.

### 갈륨 방울 하나가 유리에서 튄 직후

```sh
python scripts/rebuild.py "$work" bounce --jobs 4
NX_CPU=1 python scripts/rebuild.py "$work" render --models bounce
```

- `sim/bounce_sweep.py`가 2,430개 자세와 별도 검산용 900개를 계산한다. `bounce_report.py`는 세로 단면과 비축 3차원 모형의 감도, 432가지 전극 조합, 전하 분리 에너지를 저장한다. `bounce.json`의 d는 중심 높이 mm, energy는 ±1 pC 쌍의 에너지 pJ다.
- `sim/bounce_meter.py`에서 열한 입력을 792조건으로 계산한다. `bounce` 뒤에 `--spice "$(command -v ngspice)"`를 주면 3종 회로를 별도로 확인한다. 설치 정보는 아래의 두 방울 실험과 같다. `metal-bounce-input-*.csv`의 열은 ms, 기준 전압을 뺀 mV, 빈 시험의 mV다. 반면 `metal-bounce-wave.csv`의 out_V는 V다.
- `cad/bounce.py`는 지름 8 mm인 빈 공간에 둘러친 13개 고체와 시험 구의 형상을 구분한다. STEP에 액체가 없고 GLB에 움직일 수 있는 금속 방울이 있다. `render`에는 공통 광학 자료와 Blender가 필요하다.
- `tests/sim/test_bounce.py`는 전하·에너지 보존, 각도 해와 회로를, `tests/web/bounce.test.ts`는 결합 운동, 부호와 오차 범위, CSV의 두 시간 구간을 확인한다. 이 시험은 계산의 일관성을 다룬다. 합금이 실제로 얼마나 튀고 대전될지는 직접 측정해야 한다.

### 회전 수조와 방울 영상

```bash
python scripts/rebuild.py "$work" orbit
python -m pytest tests/sim/test_orbit.py -q
node scripts/track.mjs
```

- `orbit`은 전체 원통 형상과 운동을 다시 만든다. 외부 자료를 내려받지 않아도 된다. `sim/orbit.py`에서 60초 조건과 제어기를 고르고, `orbit_wall`과 `orbit_flow`에서 벽 저항과 회전 전달을 계산한다. `orbit_lid`, `orbit_focus`, `orbit_lock`, `orbit_shape`가 한 장 또는 두 장의 막, 300초 경로와 실제 휜 경계의 순간 속도를 비교한다.
- `orbit_season`에서 158조합을 고르고 `orbit_oil`에서 지름 4 mm 방울의 5분 시험과 20 Hz 경로를 기록한다. `orbit_pressure`는 표면 응력의 2~8차 구면 조화 성분으로 선형 변형을 추정한다. 변위는 반지름과 비교할 별도 출력이다. 계산한 유동을 이 값으로 다시 바꾸지는 않는다.
- 기준 파일은 `web/public/lab/metal-orbit-*.csv`, `web/app/gallium/orbit*.json`이다. `limit`이 61 또는 301이면 정해진 검사 시간 안에 이탈하지 않았다. `cad/orbit.py`는 한쪽 막과 양쪽 막 STEP을 각각 만들고 다시 읽어 153쌍과 210쌍의 간격을 검사한다. 오일 셀은 양쪽 막의 도면을 공유한다.
- 두 MP4는 연구 묶음에 들어 있다. FFmpeg와 Node.js 22.18 이상으로 `node scripts/track.mjs`를 실행하면 압축된 영상을 회색조로 복원하고 `track/pixel.ts`와 `track/model.ts`로 355장의 위치 및 속도를 다시 구한다. `metal-orbit-pixels-*.csv`에서는 굴절을 생략한 값, 중앙 깊이로 보정한 값, 원래 깊이까지 사용한 값을 나란히 본다. 영상 해독기의 색 변환과 반올림에 따라 검출 좌표가 조금씩 달라질 수 있다.
- 직접 다시 그리려면 `sources`와 `orbit` 다음에 `NX_CPU=1 python scripts/rebuild.py "$work" render --models orbit orbitpair oildrum`을 실행하고 마지막에 영상 검사를 반복한다. `orbit` 영상은 7.50초부터 147장, `oildrum`은 120.00초부터 208장이다. 렌더링은 모터의 축 회전이나 막의 피로를 시험하지 않는다.
- `tests/web/orbit.test.ts`가 웹 제어기의 8가지 경로를 파이썬 결과와 비교한다. 일정한 회전에서 속도 복원, 빈 영상 거부, 눈금과 좌표 파일, 막의 부피, 온도·기울기 집계 및 3D 위치도 확인한다.

### 정지한 방울과 평판 사이의 오일막

```bash
python scripts/rebuild.py "$work" settled
python -m pytest tests/sim/test_settled.py -q
```

- `settled`는 `orbit`을 실행하지 않아도 된다. `sim/orbit_cap.py`에서 위쪽 곡면을 적분하고 `sim/orbit_rest.py`에서 그 곡면과 아래쪽 윤활막을 연결한다. `sim/orbit_stop.py`가 열 조건, 129개 시각, 비교 계산 15가지를 기록한다. `tests/web/settled.test.ts`가 브라우저용 윤곽의 부피와 고리 넓이, 강체의 시간을 확인한다.
- `web/public/lab/metal-orbit-rest.csv`에서 0번의 28,800초를 찾는다. 가운데 두께 center는 약 9.913 µm, 최소 두께 gap은 0.561 µm, 최소점 반경 r은 0.932 mm다. force 열은 받은 하중을 중력과 부력의 차로 나눈 비다. `-audit.csv`는 시간표가 더 성겨서 마지막 자릿수가 약간 달라진다. 이 계산은 전원 차단 직후의 낙하, 막 파열, 실제 접촉과 재출발을 검증하지 않는다.
- `sources`와 `settled`를 마치고 `NX_CPU=1 python scripts/rebuild.py "$work" render --models settled`를 실행하면 아래쪽 단면 `-film.csv`와 위쪽 `-shape.csv`로 유리 용기 속 방울을 다시 그린다. 3D 모형은 8시간, 옆모습은 처음과 1분, 8시간이다.

### 유리에서 물러날 때의 유막과 전기력

```sh
python scripts/rebuild.py "$work" turn attraction --jobs 3
python -m pytest tests/sim/test_turn.py -q
python scripts/rebuild.py "$work" sources render --models turn
```

- `turn`과 `attraction`은 각각 자신의 정지 형상부터 다시 만든다. 두 단계 모두 원격 물성 다운로드 없이 실행된다. 렌더링할 때는 `turn`에서 얻은 `web/public/optics/turn.bin`, `web/app/gallium/orbit-turn.json`과 `sources`의 조명·재질을 사용한다. 축대칭이고 유리 방향의 하중만 뒤집는다. 실제 회전 중의 옆 흐름과 막 파열은 이 두 계산의 대상에서 제외한다.
- `metal-turn-trace.csv`는 8시간 정지한 지름 4 mm 방울의 기준 궤적이다. 시간 t는 초, 유리에서 잰 최소 틈 gap과 중심축 위의 틈 core는 µm, 최소 틈의 반경 r, 부피중심 cm과 가장 먼 끝 apex는 mm다. speed는 mm/s, suction과 peak는 각각 최소 압력의 음수와 최대 상대압이며 Pa다. lambdaOut은 강체 구의 저항에서 국소 오일막 몫을 뺀 무차원 배수다. load는 유리 방향이 양인 유효 하중을 부력을 뺀 무게로 나눈 값이다. 첫 행은 하중을 바꾸기 전이다.
- `metal-turn-sphere.csv`는 구에 대한 전체·국소·차이 배수를, `metal-turn-cases.csv`는 26개 변형을 기록한다. h1부터 h100은 틈이 정한 µm 이상으로 계속 유지되기 시작한 초다. cm10과 cm100은 중심 이동량이 각 거리에 도달한 시각이다. `metal-turn-profile.csv`에는 선택한 시각의 반경별 간격과 상대압을 담았다.
- `turn.bin`은 리틀 엔디언 32비트 부동소수, 시각별 738개 (반경 mm, 깊이 mm) 쌍이다. 유리 쪽 중심부터 바깥으로 나갔다가 반대편 중심으로 돌아온다. 212개 시각은 `orbit-turn.json`의 series 각 행 첫 열이다. 나머지는 trace의 gap, r, core, cm, apex, speed, suction, peak, lambdaOut, load 순서다. 25 fps 영상의 0~140번은 i/25초, 141~165번은 5.6초부터 마지막 시각까지 25구간이다. `turn.glb`는 기준 첫 장면의 모형이다. 브라우저는 같은 오브제의 금속 표면을 단면 좌표로 갱신한다.
- `attraction`은 유리 위의 전하를 부호가 음인 고리, 금속을 양인 도체로 둔다. 같은 전하 크기로 시작한다. 0초에서 금속과 오일의 모양은 전기력을 넣기 직전이다. 고리 중심 반경은 0.924494415 mm다. ring은 0, 1, 2 순으로 폭 76.64, 17.22, 3.65 µm다. q는 유리 전하의 크기 pC, density는 µC/m²다. lifetime 0은 전하 보존 대조군이며 양수는 양쪽의 같은 완화 시간(초)이다. `metal-turn-electric.csv`의 stop은 0.1 µm에 도달해 계산을 중단한 초다. 이 경우의 h100은 비워 둔다.
- `metal-turn-infinite.csv`는 틈을 일정하게 한 평면 해다. shorted만 두께 2 mm 유리 뒤에 0 V 전극을 둔다. `metal-turn-static.csv`와 `metal-turn-density.csv`는 오일 속 도체의 순전하를 독립적으로 바꾼 정지 비교다. 각 면의 전위는 V, 힘은 µN, 압력은 Pa, 장은 MV/m, 좌표는 mm다. `metal-turn-charged-trace.csv`의 force와 front는 방울 전체 및 유리 쪽 부분의 수직력을 각각 부력을 뺀 무게로 나눈 값이다. energy는 위치에 대한 에너지 미분으로 얻은 같은 비율이다. used는 이번 흐름 계산에 쓴 예측값, split은 다시 계산한 힘과 예측값의 국소 차이 절댓값을 전부 더한 비율이다. scale 0인 9개 국소 띠 대조군에는 독립적인 곡면 전기장 해가 없다. 38개 곡면 계산의 check는 두 수직력 비율 간 최대 차이다.
- `tests/sim/test_turn.py`에서 구의 해석해·기하학·전위 커널·압력 미분·전하 보존을 대조한다. `tests/web/turn.test.ts`는 단면별 체적, 폐곡면, 각 시각과 전하·밀도 전환을 검사한다.

### 유리를 떠난 방울의 이동과 세 눈금 측정

```sh
python scripts/rebuild.py "$work" transit --jobs 3
python -m pytest tests/sim/test_transit.py -q
node scripts/transit_check.mjs
node scripts/transit_paper.mjs
python scripts/rebuild.py "$work" sources render --models transit
```

- `transit`은 연구 묶음의 `turn.bin`과 `orbit-turn.json`에서 출발한다. 원시 형상이 필요하면 먼저 `turn`을 재생성한다. `sim.transit_run`이 28개 궤적을 계산하고 `sim.transit_view`가 표면 880개, `sim.transit_report`가 유체·형상·광선 표를 만든다. 마지막에 `cad.transit_card`와 두 판독기도 실행한다. Node.js 22.18 이상, FFmpeg, Poppler의 pdftoppm을 설치한다. 재생성한 형상이 기본 예제와 다른 경우에는 함께 제공한 MP4가 옛 형상이므로 해당 조건의 영상을 새로 렌더링하고 판독한다.
- `transit.bin`은 리틀 엔디언 float32이다. 구속 조건 631개와 자유 조건 249개를 이어서 저장했다. 각 시각은 천장 쪽에서 내려오는 241쌍의 (반경, 높이) mm이다. `transit-poses.json`에는 밀리초, 질량중심 mm, 위·아래 틈 mm, 윤곽 중간 mm, 구에 대한 표면적비, 질량중심 속도 mm/s 순으로 쓴다. `transit.glb`는 한 시각의 정적 형상이다. 3D 화면에서는 바이너리 단면을 보간해 회전시킨다.
- `metal-transit-cases.csv`의 first·centre·last는 질량중심이 3·4.5·6 mm를 지나는 시각이다. y3·y6·y7은 가장 높은 점과 낮은 점의 중간이 지나는 시각이다. sweep은 y6−y3, tail은 y7−y6, ratio는 tail/sweep이다. close는 바닥과 최소 거리가 100 µm인 시각이다. 표의 시각 단위는 초다. early·late는 첫 단계와 마지막 단계의 속도 mm/s이다. 계산은 아래쪽 틈이 90 µm 이하일 때까지 진행하고 영상은 100 µm에서 끝낸다.
- `path`는 시간에 따른 형상·에너지, `oil`은 축 오른쪽의 오일 속도, `flux`는 순간 단면의 위아래 유량, `fit`은 분리 단면을 맞춘 오차 µm, `shell`은 동심구 저항 검산이다. `rays`와 `transit.json`의 projections는 표면의 가장 앞과 뒤에서 굴절한 광선의 극값을 구한다. 형상이 방사 방향으로 여러 겹이 되거나 벽과 닿은 경우에는 적용하지 않는다.
- 두 Node.js 명령만 실행하면 유체 계산 없이도 재현할 수 있다. `transit_check.mjs`는 두 MP4에서 25 fps, 940 × 752 해상도로 각각 149장과 53장을 읽는다. `transit_paper.mjs`는 두 A4 외곽선을 600·900 dpi로 다시 읽는다. 전자는 MP4에 포함된 음영까지, 후자는 알려진 좌표로 인쇄한 외곽선과 픽셀화만 검증한다. 종이는 유리 앞면에 투영한 점의 볼록껍질이다. 프린터·실제 카메라·합금에 대한 정확도 보증은 아니다.
- 형상 비교는 MP4에서 읽은 좌표를 먼저 구한 뒤 한다. 세 눈금 기록의 위치 오차와 시간 오차를 각 경계에 독립 적용한다. 예제 4 mm와 2 mm 두께의 유리, 14 mm 오일 통로, 9 mm 높이에 한정한다. 앞뒤가 다른 경로와 수평으로 벗어난 운동은 별도 판독한다. 배경·밝기 문턱은 예제 영상에 맞췄다. 소프트웨어 환경마다 몇 픽셀과 경계 시각이 달라질 수 있다.

### 회전식 조명과 확대경, 열팽창 보상 막

```sh
python scripts/rebuild.py "$work" loupe --jobs 3
python -m pytest tests/sim/test_loupe.py -q
python scripts/rebuild.py "$work" sources render --models loupe
```

첫 명령은 연구 ZIP에 있는 `transit.bin`, `transit-poses.json`과 고정된 윤곽 영상 여섯 장에서 출발한다. 내장 글꼴로 출력하는 PDF와 여섯 STEP, 세 개의 밀봉부 GLB도 이 단계에서 생성된다. 웹의 영상까지 새로 그리려면 Blender와 FFmpeg가 필요한 세 번째 명령을 실행한다. 궤적을 바꾸면 먼저 `transit`을 실행하고 새 형상의 마스크와 대조하려면 렌더링까지 다시 실행한다. 웹 시험은 저장소에서 `cd web` 후 `./node_modules/.bin/vitest run tests/web/loupe.test.ts`로 실행한다.

- `sim/loupe_rays.py`는 렌즈 첫 꼭짓점을 0, 눈을 −D, 물체 쪽을 양으로 잡는다. `gap`은 렌즈 뒤 꼭짓점과 유리조 앞면 사이의 등가 공기 두께다. 실제 거리는 보호창 두께의 (1 − 1/굴절률)배를 더한다. `metal-loupe-field.csv`는 용기 중심을 렌즈와 맞춘 경우, `raised`는 2 mm 올린 경우다. `sight`에는 방울의 전체 윤곽에서 평평한 유효 창을 통과한 비율, `mask`에는 Cycles와 독립 광선의 실루엣 교집합/합집합이 있다.
- `loupe-stroke.mp4`는 25 fps와 1,122 × 684 해상도로 0~5,920 ms를 그린 149장이다. `loupe.glb`에는 지지대와 거울이 있고 방울은 브라우저에서 `transit.bin`의 단면을 회전해 바꾼다. 편광의 효과는 `sim/loupe_fold.py`에서 경로별 프레넬 반사와 투과를 구해 `polar`, `seat`, `substrate`에 기록한다. 세기 단위는 거울에 도달한 비편광 빛을 1로 둔 비율이다.
- `film`과 `stress`의 pressure는 막을 사이에 둔 중앙 차압 kPa, gas와 absolute는 뒷방 기체와 중앙 오일 절대압 kPa이다. 부피 단위는 µL, 길이는 mm, 응력은 MPa이다. `bottle`에서 stored는 앞방의 산소 µmol, capture는 반응에 공급한 누적 µmol이다. saturation은 녹아 있는 두 기체가 만드는 평형 분압의 합 kPa이다. 질량 오차는 표준 상태 기체 µL이다. `limits`의 maxLeak는 공기에서 앞방으로 직접 이동하는 유효 전달계수 µL(STP)/(일·atm)다.
- `coils`는 반지름 7개, `mix`는 수치 조건과 물성 변화, `routes`는 반지름 19개·층수·온도·확산·누설을 섞은 2,052개 표본이다. `tube`와 `ends`는 1°C/분의 별도 온도 시험에서 생긴 추가 압력 Pa이다. 작은 확산계수와 가는 구멍에서 격자 영향이 커지므로 `route-mesh`를 함께 읽는다. 관의 입출구 외에 굴곡부에 생기는 손실은 실물에서 비교해야 한다.
- `cad/loupe_pack.py`는 관찰창 중심에서 오른쪽을 X, 뒤를 Y, 위를 Z로 잡는다. 부품과 내부 공간을 별개 STEP으로 내보내 다시 불러온다. 교차 부피와 오일 경로의 연결성, 3 mL 뒷방을 확인한 뒤 이 형상으로 GLB를 만든다. `packing`은 직선 통로와 두 층·세 층 통로의 이론 및 실제 설계 부피를 대조한다. 접합과 충전 공정의 허용차를 정하기 전 단계의 공칭 도면이다.

### 프리즘으로 잰 오일 두께와 면적

```bash
python scripts/rebuild.py "$work" settled oilview
python -m pytest tests/sim/test_oilview.py -q
```

- `oilview`는 `settled`에서 만든 `metal-orbit-rest-film.csv`를 읽는다. 이미 있으면 `settled`를 다시 실행할 필요가 없다. `sim/oil_light.py`의 흡수식과 `sim/interface.py`의 진폭 재귀가 같은지 먼저 확인한다. 각도는 유리 안에서 법선 기준의 도 단위다.
- `sim/oil_area.py`는 70~80°에서 561조합을 시험하고 두께별 부등식을 만든다. 129개 광학 표본에서 간격 0.25 nm로 재확인하고 두께 사이에는 2차 미분 상한을 더한다. `sim/oil_box.py`는 별도 실수식으로 광학 변수에 구간을 적용한다. `sim/oil_report.py`에서 여섯 단면을 대조하고 브라우저 데이터와 카메라 검사를 내보낸다.
- 결과는 `metal-orbit-prism-*.csv` 여섯 파일과 `web/app/gallium/orbit-prism.json`이다. `-area.csv`에서 scene 1, choice 1, range, limit 10, sign 1은 8시간 뒤 고정 표면을 80° 한 곳에서 읽은 상한이다. 오차는 손실 환산 면적의 2%에 0.002 mm²를 더한다. 계수 w는 각도별로 무차원이며 b는 시야 넓이 9 mm²에 곱한다. `tests/web/oilview.test.ts`에서 각 시각과 판독 조건, 단위 변환, 별도 해상도의 광량과 촬영 오차를 확인한다.

### 오일 속 금속과 유리의 전하 판독

연구 ZIP에는 초기 검사에 필요한 `metal-orbit-rest-film.csv`, `metal-orbit-rest-shape.csv`와 24점 응답표가 들어 있다. 형상을 변경할 때는 먼저 `settled`를 실행한다. 다음 명령은 광학 계산 `oilview`와 독립적이다.

```sh
python scripts/rebuild.py "$work" settled memory vane relax
python -m pytest tests/sim/test_memory.py tests/sim/test_vane.py -q
python -m pip install gmsh==4.14.1 pyamg==5.3.0
python scripts/rebuild.py "$work" vane3d
python scripts/rebuild.py "$work" current --jobs 3 --spice "$(command -v ngspice)"
NX_CPU=1 python scripts/rebuild.py "$work" sources render --models memory through vane quiet coin
```

- `memory`는 바깥 전극이 유리에 접한 정지·통과 상태를 계산한다. `sim/oil_shell.py`의 단위는 mm·pF·pC·V·초다. 각 전극 전하의 변화와 전극에서 유리로 흐른 양을 더한 값이 외부 전선의 적산값이다. `metal-orbit-memory-*.csv`와 `metal-orbit-gate-*.csv`에 저장한다. 이동 중의 판독 예시는 33행이다. `cad/through.py`로 두 용기를 만든다.
- `vane`은 건조 상태의 공기 틈과 외부 셔터를 계산한다. `metal-vane-alias.csv`의 바깥쪽 전하는 안쪽 고리와 정확히 같은 전위를 만들도록 구했다. `metal-vane-gap.csv`에서 공기 간격을 달리한 일곱 경우를 확인한다. NXL-03 기판의 납땜면과 도금 구멍을 포함한 공간 계산은 `vane3d`다. 수백만 사면체를 푸는 선택 단계이며 Gmsh와 PyAMG가 이 단계에만 필요하다. Gmsh는 운영체제에 따라 OpenGL 시스템 라이브러리도 필요하다. 삼각형 분할, 희소행렬 풀이와 제조 파일의 메타데이터는 환경에 따라 달라질 수 있다.
- `relax`는 두 재료의 시간비, 8시간 형상의 고정 상태, 도착 직후부터 막의 두께가 바뀌는 상태를 비교한다. 표준 시간은 오일 24.437558초이며 거의 같은 값의 유효 자리 차이에 주의한다. `metal-vane-early-trace.csv`의 채널 0과 1은 R과 Q다. 한 채널에서는 Q를 공통 전위로 고정한다. 24개 시각 중 맨 앞의 기준값도 포함한다. NXL-04를 만드는 `cad/coin_cam.py`와 두 고정식 조립체를 만드는 `cad/quiet.py`가 이어진다. NXL-03 기판의 제조 자료는 `vane` 단계에서 나온다.
- `current`는 원래 24점 판독기의 전달 함수와 회로를 대조한 다음 전류 오차를 포함해 시간별 계수를 다시 구한다. ngspice 47은 아래 두 방울 실험과 같은 실행 파일이다. 미설치 환경에서는 `--spice`와 실행 경로를 함께 생략한다. 이때 여섯 CIR은 생성하고 저장된 독립 회로 대조표는 갱신하지 않는다. 단독으로 CIR을 열 때는 각 회로를 빈 폴더에서 실행한다. 출력 파일명은 모두 `trace.dat`이다.
- `metal-vane-current-*.csv`는 168개 후보, `metal-vane-corners*.csv`는 14개 변수의 동시 변화, `metal-vane-window-*.csv`는 두 채널 22 pF의 검산 자료다. 마지막 표에서 n=22, uv=10, current=0.02가 홈페이지의 기본 조합이다. `-inputs.csv` 좌표는 오일과 유리 시간, 공기 틈, R·Q 배율, 표면 전도도, 유리 두께, 오일과 유리의 비유전율, 세 전극 끝, 시작 때의 형상 경과 시간, 배유 시간 순서다. 좌표 −1과 1이 각 변화 범위의 양끝이다. `-hold.csv`의 i가 0~187이면 vertex, 188 이상이면 188을 뺀 inside 좌표다. `vane-window.json`의 mesh는 간격별 두 대각선 방향을 번갈아 기록한다.
- 홈페이지의 전압 파일은 `seconds,R_V,Q_V` 순서다. 입력 크기 4 MB 이하, 0초부터 한 채널당 표본 간격 62.5 ms 이내다. 회로의 등가 저항은 1,000 TΩ으로 고정한다. `tests/web/current.test.ts`에서 양·음·0의 모의 신호, 포화, 시각 오류를 확인한다. 3D 조립도는 센서부터 쌓으며 고정식 기판의 측정 장면은 무거운 방울이 아래에 가도록 조립체를 뒤집어 렌더한다. 투명 전도막의 흡수와 산란은 생략했다. 정밀 광학 이미지는 Cycles에서 계산했고 웹에서 조작하는 GLB는 같은 좌표의 단순화된 메시와 실시간 재질을 사용한다.

### 관 밖의 전극과 방울 주변 네온

```sh
python scripts/rebuild.py "$work" sleeve --jobs 4
python scripts/rebuild.py "$work" sources neon
python scripts/rebuild.py "$work" lift --jobs 4
NX_CPU=1 python scripts/rebuild.py "$work" render --models sleeve annular
```

- 같은 환경에서 만든 `gas/wide.bin`과 `gas/loss.bin`이 이미 있으면 기체 계산에 필요한 두 번째 줄을 생략한다. 렌더링에는 별도로 광학 입력이 필요하다. `sleeve`와 `lift`는 서로 독립이다.
- `sim/sleeve.py`는 전기장 경계를 정하고 `sleeve_gates`는 총 13,050개 자세에서 90개 검출 경계를 평가한다. `sleeve_report`의 경로 292개, 별도 격자 36개와 파형 360개는 전하의 부호, 센서 위치와 회로의 영향이 다르다. 축 전위는 V/pC, 에너지는 1 pC 쌍의 pJ다.
- `sim/footprint_trials.py`가 29쌍에서 기준 전극을 선택하고 972개 3차원 자세를 평가한다. `annular_audit`가 4단계와 6단계로 두 절연 틈을 국소 세분해 같은 자세를 다시 계산한다. 각 72개 판별 집합의 원판과 고리 양쪽 극점은 JSON의 diskJoint와 ringJoint다. `annular_route`의 전하와 판별값 변화는 fC다. 뒷면의 배선과 절연 틈을 분리했으며 구멍 안의 도금 벽은 빠진다.
- `cad/annular_cam.py`는 제조 ZIP과 검사용 종이를 만들고 Gerbonara로 가공 자료를 다시 읽는다. `cad/annular.py`와 `cad/bounce.py`는 고체 26개와 10개의 조립 도면을 각각 재검사한다. 중심 높이 2 mm의 GLB에는 움직이는 방울이 추가된다. STEP에는 금속 액체가 없다.
- `sim/meridian.cpp`가 삼각형을 원주 방향으로 확장한 구역 안에서 전자와 그 자손을 추적한다. `meridian_runs`는 345조건의 원시 배열을 작업 폴더에 저장하고 `meridian_report`는 표와 지도를 만든다. `metal-meridian-cases.csv`의 시간은 ns다. 전자를 더 만드는 충돌과 3p 들뜸을 구분한다. `meridian_glass`는 유리 바닥에서 전자를 꺼낼 수 있는 구역을 바꾼다. `meridian_alias`는 12개 구역의 전하를 선형 계획으로 정하고 세 신호가 일치하는 두 분포의 기체 계산을 따로 수행한다. 고정 전기장과 지정한 전하량, 방출 확률에 조건부인 수치다.
- `tests/sim/test_sleeve.py`는 외부 입력 없이 작동하도록 인공 충돌표를 만들고 전자·이온·지도 사건 수, 배선 면적과 전하 보존을 검사한다. `tests/web/sleeve.test.ts`는 두 격자의 판별식과 전극 선택, 반환 행렬과 세대 생존을 대조한다. 실물에서는 시료 상태, 초기 전하, 감도, 방출 위치를 각각 검증한다.

### 유리에 전하가 생기지 않는 대조 실험

`python scripts/rebuild.py "$work" meter`로 판독기부터 확인할 수 있다. 전체 계산에는 아래 순서를 쓴다. 이미 같은 버전의 `sources neon`을 수행한 작업 폴더라면 첫 줄은 생략한다.

```sh
python scripts/rebuild.py "$work" sources neon
python scripts/rebuild.py "$work" split --jobs 4
NX_CPU=1 python scripts/rebuild.py "$work" render --models split
```

- `split_path`는 금속과 전극의 2 × 2 용량 행렬을 436개 위치·편차 조건에서 푼다. 접촉부 및 정렬 시험 80개를 더 푼다. 이동 거리는 mm, 시간은 ms, 전하는 pC, 용량은 pF, 저항은 GΩ이다. 반쪽 전위 v를 쓸 때 전극 사이 전압은 2v이다. 금속 양쪽의 총에너지 pJ는 한쪽의 q²/Cₘ이다.
- `split_fit`의 지지점 후보 819개와 위치별 정밀 검산, `split_bend`의 하중과 휨, `split_posts`의 유전체 영향, `split_reflow`의 평균 틈 평형을 구한다. `cad.split`의 중립 형상에는 액체가 빠진다. STEP을 다시 읽어 29개 고체의 406쌍과 비교한다. 장면용 단면은 같은 계산에서 가져온다.
- `split_trials`의 308개 조건은 저장한 첫 세대 결과에서 이온 귀환 행렬을 만든다. `split_cohort`는 99개 조건마다 첫 전자 16,384개를 각각 한 번만 추적해 여섯 방법으로 묶는다. `split_report`에서 주고받는 전위와 전하, 에너지, 귀환 행렬의 가장 큰 고윳값 크기와 여섯 세대 생존율을 대조한다. 초기 전하를 고정한 계산이므로 이후의 방전 밝기로 해석할 수 없다.
- `split_meter`의 일정한 50 mV와 `split_cycle`의 왕복 50 mV를 구별한다. `split_null`은 감도가 다른 두 기준으로 보정한다. `metal-split-input-*.csv`의 첫 열은 ms, 이후는 기준값을 뺀 mV이다. 16 kS/s, 153 ms, 2,449행이다. 네 차례 극성 교대 기록은 `web/app/gallium/loop/model.ts`의 `fullHeader` 순서에 맞춘다.
- 별도 회로 대조에는 [ngspice 47 소스](https://downloads.sourceforge.net/project/ngspice/ng-spice-rework/47/ngspice-47.tar.gz)로 빌드한 실행 파일을 사용했다. 소스 압축 파일의 SHA-256은 `894e649651f1838a14095e5a5439e7d3aa63e87ede14d283173fda4fcdef675f`이다. `python scripts/rebuild.py "$work" meter --spice "$(command -v ngspice)"`로 8개 회로를 각각 임시 폴더에서 실행한다. 실행 파일을 지정하지 않으면 회로 파일까지 생성하고 동봉된 ngspice 대조표는 갱신하지 않는다. CIR만 직접 열면 현재 작업 폴더의 `trace.dat`가 바뀌므로 별도 경로에서 실행한다.
- `tests/sim/test_split.py`가 전기장 에너지, 전하 부호, 기계 지지, 누설 반례, 교정을 확인한다. 웹의 표준 입력, 허용 범위와 자료 필터 검사는 저장소의 Vitest 환경에서 `tests/web/split.test.ts`를 실행한다. 기체 계산은 5 V 출발 후 접지, 계측 모형은 50 mV이며 독립된 실험이다.

### 전극 두 곳의 용량과 전하

`python scripts/rebuild.py "$work" ratio --jobs 3`를 실행한다. 축대칭 전기장과 등부피 방울의 새로운 조합을 풀기 때문에 수 분 이상 걸릴 수 있다. 단면 네 장을 그리려면 `sources board ratio` 이후에 `NX_CPU=1 python scripts/rebuild.py "$work" render --models board`를 실행한다. 렌더에서 `rim`의 상태 0, 1, 2, 3은 각각 기준, 고정, 위쪽만 이동, 양쪽 이동이다. 같은 `ratio-shapes.json`의 단면을 웹과 광선 추적에서 쓴다. `side` 등 기존 상태 108은 유리 간격이 1.08 mm인 조립도를 쓴다.

- `sim/ratio.py`가 처음 326개 기판의 두 시점 조합 5,216쌍을 만든다. `ratio_records.py`에서 시간 변화와 격자 검산 자료를 만든다. `ratio_stress.py`가 같은 기판의 전기 응답을 출력하고 1,024개 별도 조합을 추가한다. `ratio_corner.py`에서는 전기적 두께를 비슷하게 맞춘 512개 극단 조합을 추가한다.
- `ratio_fit.py`의 계수 선택에는 앞의 5,216쌍을 쓴다. `ratio_report.py`가 반올림한 계수를 추가 조건과 대조하고 용량 판정표를 만든다. 마지막 단계만 반복할 때에는 이 네 단계의 CSV가 필요하다. 공개용 파일 이름은 `web/public/lab/metal-ratio-*.csv`다.
- `np.fromfile("web/public/optics/ratio-load.bin", dtype="<f8").reshape(1862,69)`로 전기 응답을 읽는다. 열 0~7은 기판 ID, 원판과 고리의 현재 용량(fF), 보정 계수 α, 기존 전하·윗면 전하·젖은 면 전위의 감도, 노출 폭(µm)이다. 나머지 61열은 아래 접촉선에서 바깥쪽 0~60 µm까지 1 µm 간격으로 누적한 유효 면적(µm², 내림)이다. 초기 이동 경로를 다 적시지 못한 기판에서는 면적이 더 늘지 않는다.
- `metal-ratio-decision.csv`는 전하가 있는 시편과 없는 시편의 모든 쌍을 대조한 결과다. `need`와 `nullLimit`가 비어 있으면 하한이 0이어서 초기 밀도의 한계를 정하지 못했다는 뜻이다. 시험에 쓰는 용량은 전압과 전하를 동시에 재는 장치가 배선과 시간 지연을 이미 보정했다는 가정이다.

### 옆면 입사광과 편광 계산표

`python scripts/rebuild.py "$work" edge --jobs 2`로 두 장의 유리를 받치는 기판과 같은 치수에서 광학 계산만 따로 실행할 수 있다. 입력은 `web/app/gallium/rim-board-variation.json`과 `rim-board-integral.json`이다. 전극과 유리 사이 조건을 바꿨다면 먼저 `board`를 다시 실행한다. 형상까지 바꾸면 광선의 시작 위치와 받침 간섭도 다시 정해야 한다.

출력은 `web/public/lab/metal-edge-*.csv` 16개, `web/app/gallium/edge.json`과 `edge-light.json`, `web/public/optics/edge-*.bin` 4개다. 각 바이너리를 작은 바이트부터 저장한 부호 있는 32비트 정수로 읽는다. NumPy의 `np.fromfile(path, dtype="<i4").reshape(86, 2, 880) / 1e6`에서 첫 축은 `edge.json`의 `axes` 순서다. 각 방향 벡터를 10,000으로 나눠 편광 벡터에 내적한다. 둘째 축은 하한과 상한, 셋째 축은 이웃한 두 반지름이 이루는 구간이다. 측정 오차를 더해도 투영값과 겹치지 않는 구간을 제외한다. 남은 구간 전체에서 같은 표면 상태가 가능한지는 따로 확인해야 한다.

### 외부 입력과 광학 장면

`sources`와 `filters`에서 네트워크로 자료를 받는다. [PyGasMix의 고정 버전](https://github.com/UTA-NURES/PyGasMix/tree/5f056fe099fba1c25ba22d2aa8f88a93992c0231), [NIST 원자선](https://physics.nist.gov/asd), CIE의 [명소시 감도](https://cie.co.at/datatable/cie-spectral-luminous-efficiency-photopic-vision), [암소시 감도](https://cie.co.at/datatable/cie-spectral-luminous-efficiency-scotopic-vision)와 [등색함수](https://cie.co.at/datatable/cie-1931-colour-matching-functions-2-degree-observer), Poly Haven의 [작업실](https://polyhaven.com/a/artist_workshop)과 [호두나무](https://polyhaven.com/a/american_walnut_veneer)를 쓴다. 원본 다운로드 주소와 조회 조건은 `scripts/sources.json`에 있다. `sim/neon_data.py`는 원본 코드에서 수치만 읽는다. NIST 응답은 갱신될 수 있다. 해시가 달라지면 `p10-lines.csv`의 파장과 전이 확률부터 비교한다. 동영상과 외부 원자료는 ZIP에 포함하지 않았다.

Blender 5.0.1, cwebp와 libx264를 지원하는 FFmpeg를 경로에 둔다. 아래 첫 줄로 저해상도 한 장을 확인하고 두 번째 줄로 선택한 물체의 전체 시점을 만든다. `NX_CPU=1`은 Cycles에서 CPU를 사용한다. 장면 단위는 mm다. `optics/views.txt`의 열은 물체, 높이, 최대 샘플 수, 숫자 또는 상태 번호, 시점이다. `render`에서 `--models`를 생략하면 모든 시점과 동영상을 만든다.

```sh
NX_CPU=1 blender -b --factory-startup --python-exit-code 1 -P optics/objects.py -- "$work/geometry" pressure 320 4 1 front "$work/inputs"
NX_CPU=1 python scripts/rebuild.py "$work" render --models pressure mirror
```

- `geometry` 이후 `p10`, `fixture`, `bench`, `pressure`, `mirror`, `reader`를 만들 수 있다. 별도 계산으로 바꾼 수치와 대조할 때는 해당 단계도 먼저 다시 실행한다. 실내 장면과 고정구, 건식 막에는 `sources`의 조명 자료를 사용한다.
- `gallium`은 `metal`과 `merge`, `single`과 `prism`은 `prism`, `bubble`은 `bubble`, `emitter`는 `emission`, `flare`는 `metal`과 `feedback`이 필요하다. `patch` 장면은 `sources`, `neon`, `patch` 이후 `python scripts/rebuild.py "$work" render --models patch`로 만든다. `sources`에서 받은 실내 조명이 필요하다.
- `sources`를 마친 뒤 `bridge` 계산에서 두 판의 형상을, `pulse` 계산에서 구간별 광원을 만든다. `python scripts/rebuild.py "$work" render --models bridge pulse`로 각 시점을 렌더한다. 조명이 켜진 3D 장면은 별도로 노출을 올린 것이다. 실제 실내 밝기 판단에는 `flash`를 사용한다.
- `rings`를 마치면 `python scripts/rebuild.py "$work" render --models rings`로 동심원 전극과 액적을 함께 그린다. `web/public/optics/rings.bin`은 간격 순서에 맞춘 단면이며 GLB에는 3 mm 상태가 들어 있다. 간격 목록은 `web/app/study/ringGaps.ts`와 대조한다.
- WebP와 MP4는 경로 추적으로 만든다. GLB는 웹에서 회전하는 형상이다. 광원, 금속 반사율, 거칠기, 노출은 특정 시편에 맞춘 교정값이 아니다. 웹에서 분리해 보는 형상과 발광·유체의 바이너리 자료를 한 세트로 보관한다. 인쇄물은 눈금을 실측한 다음 쓴다.

### 한 부호의 전하가 낼 수 있는 힘

```sh
python scripts/rebuild.py "$work" force
python -m pytest tests/sim/test_force.py
```

NumPy와 SciPy로 `web/app/gallium/force`의 JSON 다섯 개와 `web/public/lab/metal-force-*.csv` 여섯 개를 생성한다. 기준 입력은 밀도 10 pC/mm², 반경 4 mm 이내의 전하, 반경 8 mm의 감지판이다. 기체만 있는 틈을 사용한다. `sim/force_plate.py`의 앞면 모형은 `back=0`, 밀봉창은 `back>0`이고 길이는 모두 mm이다. `mg`는 9.80665 µN 단위의 힘이며 `q`는 감지판 유도 전하의 부호를 뒤집은 pC 값이다. 질량이나 합금의 실측 대전량이 아니다.

- `coeff`와 `pairs`는 점 하나의 응답과 두 점의 겹침이다. `vertical`은 수직 차분 검산이다. 무한 감지면의 힘을 점전하 응답으로 나눈 값이 한 부호에서 어떻게 달라지는지 확인한다.
- `maps`는 표본을 각 방향으로 512개 쓴 주기 계산이다. `check`는 격자, 접지벽과 주기 폭의 영향이다. `ring`은 격자보다 가는 고리를 베셀 함수로 따로 적분한다.
- `tests/web/force.test.ts`가 브라우저에서 사용하는 2차원 변환을 180개 표본과 비교한다. CSV 판정은 한 쌍에서 시간과 간격 순서가 맞고 유리와 기체 조건이 같아야 실행된다. 기본 세 쌍은 합성 신호이다. 실제 용기의 곡률이나 잔류막에 의한 전위차를 입력 자료가 스스로 검증하지는 않는다.

### 유리 밖의 금속막과 뒤 전극

```sh
python scripts/rebuild.py "$work" head --jobs 3
python -m pytest tests/sim/test_head.py
python scripts/rebuild.py "$work" render --models head
```

계산은 NumPy·SciPy, 도면은 CadQuery·trimesh를 사용한다. `force`의 함수를 가져오며 별도의 다운로드나 선행 데이터는 필요 없다. 렌더를 생략해도 3D 모형과 STEP을 얻는다. 마지막 줄은 같은 작업 폴더에서 Blender 5와 cwebp로 이미지 다섯 장을 만든다. 접지형 건식 검출기와 교정판의 설계 계산이다.

- `head_range`는 기준 기판과 통기구가 있는 기판에서 각 720조건을 푼다. `head_motion`과 `head_plate`의 운동 좌표는 m, 힘은 N이다. 출력의 시간은 s, ms라는 열은 ms, 이동과 틈은 µm, 속도는 mm/s, 가속도는 m/s²이다. 0.01 mg 상당 이하가 유지되는 첫 시각을 1 ms 간격으로 찾는다. `head_breath`는 기준안의 전극 두께와 외곽 통로를 추가로 푼다.
- `head_report`는 막과 기체의 정적·동적 계산, 원형 경계의 베셀 함수 검산, 온도와 장력 표를 만든다. `head_wall`은 접지된 외곽이 먼 힘을 줄이는 쪽을 평가한다. `head_edge`는 유리 끝에서 돌아오는 근거리 전기장과 반경 공차까지 넣는다. 이 단계의 반경과 깊이는 mm이고 앞 간격과 유리 두께 입력은 µm이다. `head-alignment`의 offset은 한쪽의 반경 허용 폭을 mm로 쓴다.
- `web/app/gallium/force/decision.ts`와 `gauge/records.ts`는 거리 두 곳의 조건부 상한과 판독 정수 범위를 처리한다. 오차가 실제로 보장되는지 파일 자체로 확인할 수 없다. 포화, 미확인 배경, 대기 부족, 교정판을 분리한다. `tests/web/head.test.ts`가 같은 입력에서 파이썬의 시정수와 판정 경계를 검산한다.
- `cad/head_pack.py`는 STEP을 다시 읽어 교차 부피, 통로, 간격을 검사한다. `metal-force-head-*.step`은 mm, `head-*.glb`는 m이다. `-air`는 빈 공간, `-cut`은 실제로 반을 자른 모형이다. STEP 파일의 생성 일시와 Cycles의 장치별 잡음은 비교에서 제외한다. 계산 CSV·JSON은 같은 환경에서 수치와 행 순서를 대조한다.

### 두 유리관 위의 방울과 뒤판 조명

```sh
python scripts/rebuild.py "$work" rail --jobs 4
python -m pytest tests/sim/test_rail.py
python scripts/rebuild.py "$work" sources render --models rail
```

첫 줄은 외부 자료 없이 표면 형상, 광선, 물 시험, 도면과 GLB를 만든다. Python에 NumPy, SciPy, CadQuery, trimesh와 인쇄물 의존성이 필요하다. 마지막 줄의 배경과 목재 자료를 받아 두었다면 `sources`를 뺀다. 같은 작업 폴더에서 Blender Cycles로 12장, 흰 광원으로 검산할 6장과 121프레임을 만든다. 가속기와 Cycles 버전에 따라 픽셀의 난수 오차가 달라진다. 이 두 단계의 결과로 `metal-rail-*.csv` 26개가 생긴다. `probe`, `scan`, `frame`, `frame-check`는 광선 추적과 영상 변환 단계에서 쓴다.

- `sim/rail_cap.py`와 `rail_shape`에서 길이 mm, 질량 g, 표면장력 N/m, 밀도 kg/m³, 힘 mN을 쓴다. 표면 계산의 x는 두 관을 가로지르는 방향, y는 관의 길이 방향, z는 위쪽이다. CAD와 조명은 (X,Y,Z) = (y,−x,z)다. `rail_cases`의 `basePressure`는 기준점 z = origin에서 안팎의 압력 차이 Pa다. `lineY`는 두 접촉선 전체가 길이 방향으로 당기는 힘이다. `rail_law`는 첫 이탈과 두 이동 규칙을 따로 푼다. `rail_strength`의 고유값은 에너지 변화의 부호만 비교한다. 격자에 따른 값의 크기는 고유 진동수가 아니다.
- `rail_light`와 `rail_guard`는 높은 쪽 표면에서 한 번 반사된 광선의 유효 면적을 mm²로 계산한다. `rail_mask`는 직사광을 막는 입구 높이를 찾고 두 누적합으로 151가지 평판 조합을 비교한다. 밝기와 색은 공칭 치수에서 구한다. `metal-rail-baffles.csv`와 `metal-rail-mask.csv`의 match는 위치마다 목표 구역에서 온 빛의 비율을 낸 뒤 평균한 값이다.
- `rail_water`에서 `length`는 앞 관 윗면보다 높은 물의 가로 폭, `above`는 관 윗면부터 잰 높이, `ul`은 µL다. `rail_interpolate`는 표 밖의 81개 점에서 직접 푼 값과 보간 결과를 비교한다. 웹의 `caliper.ts`는 사면체 내부를 평면으로 잘라 부피와 각도 범위를 계산한다. 사진의 x와 y는 왼쪽 위 원점에서 오른쪽과 아래 방향의 픽셀 수다. 도안의 50 mm 선으로 배율을 확인한다.
- `cad/rail_pack.py`는 101개 고체의 STEP을 다시 읽고 교집합 부피를 검사한다. GLB에는 닫힌 금속 방울도 담는다. STEP 생성 시각과 인쇄물 메타데이터는 실행 시각에 따라 달라진다. `optics/rail.py`는 같은 CAD를 삼각형으로 바꾼 자료와 더 조밀한 방울을 쓴다. 0.5 mm씩 옮긴 영상의 재생 속도는 25 fps다. 접촉선 속도를 측정한 기록으로 쓰지 않는다.
- 연구 묶음에는 1,346 × 756, 25 fps의 `rail-flow.mp4`가 들어 있다. `python -m sim.rail_frames`만 실행하면 FFmpeg로 MP4를 다시 읽어 측정 창 3개와 문턱값 4개의 12가지 조합만 저장한다. 압축 전 이미지와의 비교까지 유지하려면 광선 추적을 마친 뒤 `python -m sim.rail_frames "$work/geometry"`를 쓴다. `rail-stroke`의 PNG 121장까지 합쳐 24조합, 총 2,904행이다. 두 색의 점수가 한 설계선 부근에서 순방향으로 한 번만 교차하는지 검사한다. 색 점수는 8비트 표시값의 차이로, 선형 광량과 구분한다.
- `sim/rail_probe.py`는 `$work/geometry/sample0.npy`부터 `sample5.npy`까지의 선형 녹색 채널로 적분한다. 차례로 128회 방울, 256회 방울, 256회 빈 셀을 비교하며 짝수는 세로 칸막이만, 홀수는 경사판과 아래 가림판도 쓴다. 선형 영상은 아래 행부터 쌓인다. `tests/web/rail.test.ts`는 길이와 간격, 접촉선 힘, 조명 선택과 조립도를 검증한다. 가정에서 출력하는 파일은 `web/public/lab/metal-rail-water.pdf` 한 장이다.

### 두 유리관 속의 전극과 통과 중의 판독

연구 ZIP을 푼 폴더의 최상위에서 먼저 아래 한 줄만으로 에너지 하한을 확인할 수 있다. 외부 설치 없이 Python 3 표준 라이브러리로 실행한다.

```sh
python3 sim/core_certificate.py
```

- 입력은 `web/public/lab/metal-core-witness.json.gz`다. 단면 15개의 위치와 꼭짓점 좌표는 µm 정수, 함수 값은 10,000으로 나눈다. 중심에서 앞뒤 2.35 mm, 좌우 2.10 mm, 관 중심 대비 높이 −0.05~4.10 mm인 상자 중 반지름 1 mm인 두 관 바깥에서 함수가 1인지 검사한다. 기체의 비유전율은 1.01 이하, 유리와 막은 9 이하, 전극은 관 중심에서 0.40 mm 이내라는 조건이다. 단면 끝과 외부 전극에서 함수가 0이 되도록 한다.
- 영역을 좌우와 앞뒤로 대칭 복제한다. 65,100개 삼각기둥에서 기울기의 제곱 적분을 정수 나눗셈으로 각각 올림한다. 길이 60 mm, 너비 3.02 mm 이상의 일정한 자국이 전부 방울 중심 뒤에 있고 처음에는 중성, 밀도는 한 부호로 고르며 같은 크기의 반대 전하가 방울에 남는다고 가정한다. 단면마다 상한을 적분한 상쇄 길이 3.1719765 mm를 빼고 코시·슈바르츠 부등식을 쓴다. `lower`와 `gravity`는 pJ, `integerMargin`은 그 차이의 정확한 분수다. 이 계산은 133.24 µC/m²가 유리에서 관측되었다고 가정할 때의 에너지 검사다. 실제 접촉 대전량은 별도 입력이다.
- 전체 계산에는 위의 실행 환경에 더해 3차원 격자 TetGen과 다중격자 풀이 PyAMG가 필요하다. 별도 가상환경에서 아래처럼 설치한다. TetGen 래퍼의 형상 입출력은 배열만 사용한다. 3차원 그림까지 만들려면 Blender Cycles도 필요하다.

```sh
python -m pip install --no-deps tetgen==0.8.3 pyamg==5.3.0
python scripts/rebuild.py "$work" core --jobs 3
python -m pytest tests/sim/test_core.py
python scripts/rebuild.py "$work" sources render --models core
```

- 실행 폴더에는 앞서 계산한 `web/app/gallium/rail/stroke.json`이 들어 있다. 원자료를 바꿨다면 먼저 `rail` 단계를 재계산한다. `sim.core_runs`가 `$work/core`에 고유한 990건을 저장한다. 코드·격자 도구 버전과 물성·위치·전극 규격을 묶어 결과를 구별한다. 같은 폴더로 다시 실행하면 남은 조건만 푼다. 반복 해법이 끝난 뒤 원래 연립방정식에 다시 넣어 잔차를 검사한다. 비정상적으로 큰 강성 행렬 대각값이나 잔차가 있으면 중단한다. 같은 조건에서도 라이브러리나 운영체제가 바뀌면 격자가 달라질 수 있다.
- `sim.core_report`는 1 mm 칸에 대한 감도, 대칭 두 관의 방울 전하, 각 위치의 판독과 에너지, 밀도 복원 오차를 계산한다. 전극의 자유전하 변화를 부호 반전한 값이 판독 Y다. `sim.core_slice`는 6개 상태에서 두 입력을 비교한다. 도착 3개 상태는 가운데 부분도 따로 잘라 모두 9개 단면이다. `core-*.bin`에는 재료 번호 1바이트씩, 물리량 종류마다 리틀엔디언 부호 있는 16비트 값이 이어진다. 실제 값은 `fields.json`의 눈금에 정수를 곱해 32767로 나눈다. `sim.core_trial`은 독립 검사용 함수를 만들고 표준 라이브러리 검사기에 통과시킨다.
- `sim.core_network`는 61개 위치에서 C와 R의 2×2 용량 행렬을 다시 계산한다. `sim.core_amp`는 400가지 동작점과 600가지 교정 조건을 검사한다. 전압 CSV의 `out_V`는 출력에서 기준을 뺀 실제 부호다. `t_s`는 출발을 0으로 둔 초다. 웹 판독기는 출발 5 ms 전까지를 기준으로 삼고 그 마지막 시점부터 적분한다. `--spice /실행파일/경로/ngspice`를 core 단계에 추가하면 +7 mm 용량을 고정한 별도 회로 계산도 실행한다. 생략할 때는 두 회로 파일만 새로 쓰고 기존 비교 수치는 갱신하지 않는다. 이 비교는 ngspice 47로 실행했다.
- `cad.core_pack`은 18개 고체를 STEP으로 검사한 뒤 방울을 포함하는 두 GLB를 만든다. Blender는 같은 부품에서 가져온 삼각형과 별도 표면 격자를 쓴다. 촬영한 갈륨 시연은 렌더링 자료와 분리했다. 원본 영상의 URL, SHA-256, 판독 좌표는 `web/app/gallium/core/frames.ts`에 있다. `tests/web/core.test.ts`는 192가지 판독, 실제 출력 방향을 쓴 모의 전압 CSV, 9개 단면, 두 GLB, 교정, 처짐과 에너지 하한을 검산한다.

### 유리에서 떨어지는 액체금속의 윤곽과 전하 추정

[보충 영상과 수치표](https://www.nature.com/articles/s41467-025-66383-7)는 ZIP에 넣지 않는다. 이미 계산한 전하 판독을 되풀이할 때는 `samples.json`과 CSV가 들어 있어 원본을 받을 필요가 없다. 숫자는 순서대로 프레임 번호, 80번부터 경과한 초, A·B·C 전극에서 읽은 전하(pC)다. 전하 증폭기의 원전압을 넣지 않는다. 반전 부호, 이득과 기준선, 시간차, 누설을 먼저 교정한다.

```sh
python -m sim.peel_inverse web/public/lab/metal-peel-example.csv --error-fc 5
python -m sim.peel_continuous web/public/lab/metal-peel-example.csv --error-fc 5 --all-rates
python -m sim.peel_continuous web/public/lab/metal-peel-opposite.csv --zones 2 --error-fc 5 --all-rates
```

첫 명령은 소멸 시간 후보 57개를 검사한다. 둘째는 모든 양의 시간 상수와 전하가 사라지지 않는 극한을 다룬다. 기본값은 유리 전면이 같은 전하 밀도를 갖는다고 둔다. 세 번째는 안쪽과 바깥쪽의 넓이를 반씩 나눠 서로 다른 밀도를 허용한다. 두 구역은 같은 속도로 전하를 잃는다. 공통으로 금속 전위를 시각별로, 계측기의 영점과 선형 드리프트를 전극별로 허용한다. `--error-fc`는 교정 뒤 각 값의 최대 오차다.

- `--scenario`는 example·opposite의 경우 hold, moving·split·compact·offset·void는 파일명과 같고 slide·thick-clean은 thick을 쓴다. 15행인 moving을 제외하면 20행이다. 멈춘 동안 같은 프레임 번호가 반복된다. 시각과 프레임 순서를 바꾸면 거부한다. 형상과 전극이 바뀌면 전기장과 시간표를 먼저 계산한다.
- `outer_low`와 `outer_high`는 면적 평균 초기 전하 밀도(µC/m²)를 바깥에서 감싼다. 수치 오차는 별도다. 고정 시간에서 찾은 예의 양 끝이 `low`와 `high`다. `closed=false`이면 허용 간격 내로 좁히지 못했다. 양쪽 바깥 경계가 null이면 조건을 만족한 구간이 없다. `tail=both`이면 사라지는 시간이 매우 짧아질 때 양과 음 모두 무한히 커질 수 있다는 뜻이다. 무한대는 문자열로 출력한다. 수치 표와 모의 기록을 실물 대전량으로 사용하지 않는다.

전체 재계산은 별도 복사본에서 실행한다. `peel-sources`는 출판사에서 AVI 6개와 XLSX 1개를 받아 SHA-256으로 대조한다. 미리 받은 파일은 원래 이름으로 `$work/peel`에 둔다. `--verify-clock`에는 ffprobe가 필요하다. 시각은 0번부터 해독한 프레임 기준이다. AVI의 평균 속도와 표기 프레임 수를 그대로 쓰지 않는다.

```sh
python -m pip install opencv-python-headless==4.13.0.92 gmsh==4.14.1
python scripts/rebuild.py "$work" peel-sources
python -m sim.peel_sources "$work/peel" --verify-clock
python scripts/rebuild.py "$work" peel
PEEL_ORIGINALS="$work/peel" python -m pytest tests/sim/test_peel.py -q
python scripts/rebuild.py "$work" sources render --models peel
```

- `sim.peel_report`가 2,876장을 해독해 윤곽 583개, 경계와 표식, 형상 가정을 바꾼 계산을 기록한다. `sim.peel_field`와 `sim.peel_eccentric`은 전극과 액체 사이의 전기장을 구한다. `sim.peel_joint`는 배치 698개와 정지 조건 16개를 조합한다. 정지 후 같은 형상을 유지하는 구간과 전기 신호는 모의시험이다. `sim.peel_balance`는 중력과 표면장력으로 모양을 대조하고, `sim.peel_continuous`는 소멸 시간 전체에 대한 경계를 갱신한다.
- 네 번째 줄에 `--spice /경로/ngspice`를 더하면 고정 정전용량의 증폭기 회로를 별도로 계산해 `metal-peel-spice.csv`를 쓴다. ngspice 47로 확인했다. 생략하면 이 표는 갱신하지 않고 `metal-peel-check.cir`를 생성한다. 회로 적분용 299행의 `metal-peel-source.csv`는 위 판독기에 바로 넣을 수 없다.
- 마지막 명령은 정지 장면 일곱 장을 다시 그릴 때만 사용한다. Blender의 설정은 `optics/views.txt`와 `optics/peel.py`를 따른다. 웹 저장소에서는 `tests/web/peel.test.ts`가 표의 수치, 두 전하 판독 알고리즘과 GLB로 저장할 삼각형의 폐곡면·부피를 대조한다.

### 유리 밖 전극과 갈륨 방울

이 절은 이전 실험에서 얻은 방울의 크기와 비교 강성을 고정한 채 새 전하를 가정한다. 원본 영상이 없어도 수치 계산이 가능하다. ZIP과 저장소의 파일을 다시 쓰므로 새 폴더에서 실행한다. 위 Python 환경에 CadQuery, trimesh, SciPy, Pillow, Matplotlib, fontTools, Brotli와 아래 렌더링 의존성을 준비한다. 회로 대조에는 ngspice 47을 썼다.

```sh
work="$(mktemp -d)"
python -m pytest tests/sim/test_shell.py -q
python scripts/rebuild.py "$work" shell --jobs 2 --preview
python scripts/rebuild.py "$work" shell --jobs 2 --spice "$(command -v ngspice)"
python -m pytest tests/sim/test_shell.py -q
```

- 원본과 같은 설정에서 다시 검산하려면 한 폴더에서 계산 중인 표를 수정하지 않는다. 광학 계산은 특히 오래 걸린다. 전체 명령에 앞서 `python -m sim.shell_guard`와 `python -m sim.shell_leads`만 실행하면 경계의 부호와 배선 용량을 빠르게 확인할 수 있다. 원본 표는 `web/public/lab/metal-shell-*.csv`, 화면용 자료는 `web/app/gallium/shell/*.json`이다. 표마다 각도가 도 또는 라디안, 거리가 mm 또는 µm이므로 [자료실](https://wongyu-shin.github.io/neo-nixietube/gallium/shell/audit/#data)의 열 설명을 따른다.
- `shell_field`, `shell_cap`, `shell_atlas`는 구형 방울의 전하 전달과 두 전극을 계산한다. `shell_space`는 같은 곡면에서 정지한 외부 도체에 허용된 전하 분포 공간을 넓혀 상한을 비교한다. `shell_surface`는 부피와 중심을 고정한 채 전기 압력과 표면장력의 평형을 풀고 `shell_plane`은 무한 평판의 푸리에 응답을 쓴다. 두 해법은 서로 다른 유리 형상을 다룬다.
- `shell_trials`, `shell_map`은 21개 모양과 압력 지도를 만든다. `shell_search`, `shell_repeat`, `shell_edge` 순으로 768가지 형상의 낮은 차수와 높은 차수를 비교한다. 비어 있는 열은 미수렴을 포함한다. 한 경로에서 풀리지 않았다는 이유만으로 평형이 없다고 결론 내릴 수 없다.
- `shell_modes`의 강성은 힘과 에너지 및 선형 응답에서 각각 계산한다. `shell_support`는 구 궤적의 수직 하중과 받침을 보정한다. `shell_circuit`은 `metal-shell-{point,wide,sheet}.cir`를 생성하고 945개 주파수·손실·형상 조건을 비교한다. `shell_width`, `shell_stock`, `shell_window`, `shell_fraction`과 `shell_guard`는 신호 기울기와 잔류 전하 비를 바꾼다. 145 µm 평판, 처음 틈 49 µm, 유전율 4.6, 폭 1.25 mm, 전하 90 pC, 반대 전하 45%의 k400 열이 36차와 72차에서 서로 다른 부호인지 확인한다. `shell_leads`의 90개 공기 중 전선은 원통 두 개만의 비교다.
- `shell_slit`의 파동 계산은 렌더링에 의존하지 않는다. `shell_sight`, `shell_sections`, `shell_round`, `shell_three`, `shell_fan`은 파장과 편광에 따라 단면별 밝기를 계산한다. `shell_contrast`는 이동만으로 가능한 구의 혼합과 형상의 차이를 선형계획법으로 비교한다. `shell_blind`는 보지 않은 구 높이와 촘촘한 격자의 대조군이다. `cad.shell_card`는 A4 한 장, `sim.shell_photo`는 카메라와 종이 변형을 바꾼 시험용 영상 다섯 장을 만든다.
- `cad.shell_pack`의 STEP 네 개에는 처음 틈을 재는 완전한 구가 있다. GLB 네 개에는 변형된 삼각형 표면이 들어 있다. 좌표는 mm로 저장한다. STEP의 생성 시각과 광선 추적 결과의 미세한 장치 차이는 물성 비교에 쓰지 않는다. 저장소에서는 `web` 디렉터리에서 `npx vitest run shell.test`로 계산표 44개의 필터, 보정 실패, 광학 구분, 전기 판정을 검사한다.
- 정지 장면 14장과 시점 81개씩 두 묶음을 새로 만들려면 먼저 같은 작업 폴더에 `python scripts/rebuild.py "$work" sources`로 광원 자료를 준비한다. Blender와 cwebp가 있는 환경에서 `NX_CPU=1 python scripts/rebuild.py "$work" render --models shell`을 실행한다. `optics/shell_cell.py`가 금속 형상을 만들고 `optics/shell_media.py`가 두 묶음을 NBL1으로 저장한다. 각 프레임은 시점만 바꿔 별도로 계산한다. 높이각은 −70°부터 +70°까지 1.75° 간격이다.

### 두 거울과 방울 하나의 움직임

먼저 위의 Python 환경에 OpenCV를 더한다. 명령행에서 `ngspice`를 찾을 수 있게 설치하거나 `bowl` 뒤에 `--spice /경로/ngspice`를 붙인다. 교차 검산에는 ngspice 47을 썼다. 아래 명령은 이 절만 처음부터 확인할 때 쓴다.

```sh
python -m pip install opencv-python-headless==4.13.0.92
work="$(mktemp -d)"
python scripts/rebuild.py "$work" bowl-sources
python scripts/rebuild.py "$work" bowl
BOWL_ORIGINALS="$work/bowl" python -m pytest tests/sim/test_bowl.py -q
```

- `bowl-sources`는 [Joshipura 등](https://doi.org/10.1021/acsami.8b13099)의 부록 세 건과 [Chen과 Lee](https://doi.org/10.1021/acsami.9b12493)의 부록 네 건을 출판사 보관소에서 받는다. 원본은 연구 묶음에 넣지 않는다. ACS Figshare에 표시된 조건은 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)이다. 원본 파일을 갖고 있으면 `$work/bowl/`에 원래 이름으로 두고 다운로드를 생략한다. `sim/bowl_sources.py`와 `web/app/gallium/bowl/sources.json`에 파일 지문과 그림 크기가 있다.
- 여섯 영상의 1,352장을 읽는다. C2와 C3의 시각은 컨테이너의 재생 속도 대신 화면에 표시된 촬영 번호를 확인해 3,600 Hz와 500 Hz로 복원한다. `metal-bowl-roll.csv`의 27~123번은 0부터 센 C3 장면이다. `bowl_volume`은 영상 평면에 수직인 두께를 조절해 한 가지 부피 보존 입체를 구성한다. `bowl_depth`에서 같은 부피와 옆모습으로 얻을 수 있는 중심 범위를 계산한다.
- `bowl_turn`은 낙하와 되돌림의 하한을 구한다. `bowl_forecast`와 `bowl_drive`는 장면을 시간순으로 자른 뒤 접촉 가정을 다시 맞춘다. 회전 시나리오는 공개 영상에 없는 새 입력이다. `bowl_switch`의 140개 전환 중 4개는 `bowl_net`에서 초·미터·볼트 단위의 회로로 따로 검산한다. `metal-bowl-pair-36.csv`는 두 시각이 0.25 ms 어긋난 합성 예제다. 전극 기록이 있는 원자료로 해석하지 않는다.
- `bowl_aperture`와 `bowl_chord`는 투명창과 유한한 거울의 가림을, `bowl_gloss`와 `bowl_flex`는 편광과 휨을 계산한다. `bowl_pair`는 ±30°가 같은 뒤판을 쓰는 조건에서 판독이 실패하는 조합을 찾는다. `metal-bowl-double.csv`의 위치 등 16개 입력은 −1~1로 정규화돼 있고 `worst`에서 물리 단위로 변환한다.
- `cad.bowl_pack`은 부품 81개가 들어간 STEP과 방울을 포함한 GLB를 만든다. STEP 파일의 첫 부분에는 실행 시각이 찍힌다. PDF 네 개에서 글꼴에 들어가는 시각은 `SOURCE_DATE_EPOCH`를 지정하지 않으면 동봉한 글꼴의 수정 시각으로 고정한다. 표적 치수는 100% 배율에서 50 mm 선으로 확인한다. `cradle`, `card`, `cross`는 실제 크기, `shutter`는 24배다.
- 새 폴더에서 위 단계를 실행한 뒤 실험 그룹의 JSON 26개와 CSV 40개, CIR 한 개, GLB 한 개, 사진 판독용 WebP 일곱 개 및 인쇄 PDF 네 개를 대조한다. STEP은 작성 시각을 제외하고 비교한다. 브라우저 화면의 이미지 판독과 CSV 검사는 전체 저장소에서 `cd web` 후 `./node_modules/.bin/vitest run tests/web/bowl.test.ts`로 실행한다. 5개 광선 추적 장면에서 해상도·회전·색 차이를 바꾼 240건을 검산한다.

렌더링에는 Blender와 Poppler의 `pdftocairo`, `cwebp`, FFmpeg가 필요하다. 데이터와 인쇄물만 확인하는 경우에는 생략한다. 방울 표면은 갈륨·인듐의 가시광 드루드 근사와 얇은 산화층을 쓴다. 외부 광원과 유리창, 거울의 광선을 추적한 장면이다. 발광 스펙트럼을 측정한 자료가 아니다.

```sh
python scripts/rebuild.py "$work" sources
python scripts/rebuild.py "$work" render --models bowl
```

`optics/views.txt`에서 크기·표본 수를 바꿀 수 있다. `NX_CPU=1`은 CPU 전용 실행이다. 기존 작업과 모형·해상도·재질이 같을 때만 `NX_RESUME=1`로 완성된 연속 장면 PNG를 재사용한다. `optics/bowl_sheet.py`는 인쇄 PDF의 254 dpi 면을 종이와 가림 원판에 입힌다. 나머지 장면에서는 홈과 조립품을 직접 움직인다. 연속 장면은 회전 61장, 촬영 운동 97장, 새 손잡이 입력 151장씩 두 묶음이다. `optics/bowl_media.py`는 각 WebP를 독립적으로 압축해 NBL1 헤더, 장면 수와 시작 오프셋, 마지막 바이트 다음의 오프셋을 붙인다. 수치는 리틀엔디언 32비트다. 20배 느린 MP4에서 건너뛴 촬영 번호에는 직전 장면을 유지한다. 웹·동영상 전체는 GitHub 저장소에서 받는다.

### 유리와 액체금속을 따로 옮기는 두 감지관

저장된 `web/app/gallium/peel/shapes.json`에서 두 번째 영상의 분리 이후 윤곽을 가져온다. 전하 기록은 시험용으로 만든 전압이다. 원영상을 다시 읽으려면 먼저 앞의 박리 재현 절차를 실행한다. 유리와 금속의 전하량을 추정하는 일은 저장된 계산표만으로 실행할 수 있다.

```sh
python -m sim.cup_inverse web/public/lab/metal-cups-leg-out.csv --error-fc 17
python - <<'PY'
from sim.cup_cycle import pair
from sim.cup_inverse import invert, read
from sim.cup_shape import LAB
files = [LAB / f"metal-cups-leg-{k}.csv" for k in ("in", "out")]
z = pair(files, (0.4, 0.4))
print(z["verdict"])
for c in (0, 1):
    print(invert(read(c), z["delta"][:, c], 51, (800, 50, 200)))
PY
```

기본 왕복 정지값은 약 +232.873, −232.426 fC다. 위치별 오차 51 fC, 시편과 막대의 분포 변화 한도 800과 50 fC, 홀더 전위 변화 200 mV로 풀면 유리 +31.42~+426.02, 금속 −428.44~−30.54 fC이다. `metal-cups-intervals.csv`에서 같은 조건의 해를 찾을 수 있다. `--near-mm`는 양·음전하 하한을 구할 때만 시편과 묶어 보는 막대의 길이다. 전하가 가능한 위치를 삭제하지 않는다.

전체 재계산은 별도 복사본에서 실행한다.

```sh
python -m pip install gmsh==4.14.1
python scripts/rebuild.py "$work" cups --jobs 4
python -m pytest tests/sim/test_cups.py -q
python scripts/rebuild.py "$work" sources render --models cups
```

- `cups`는 절연 막대만 있는 경우와 금속 홀더를 붙인 경우에 각각 878개 전위 문제를 푼다. 캐시는 `$work/cups/bare`와 `$work/cups/socket`에 남는다. 전기장 입력이 같다면 `python -m sim.cup_report "$work/cups/socket" "$work/cups/bare"`로 계수, 전압, 오차와 잡음 시험을 다시 쓸 수 있다. 두 명령 모두 선택 사항인 `--spice /경로/ngspice`를 받아 고정 용량의 두 증폭기를 별도로 대조한다.
- `sim.cup_bound`가 분수 연산으로 길이별 상한을 구한다. `sim.cup_cycle`의 정지 구간 판독과 `sim.cup_inverse`의 위치별 선형계획은 서로 다른 가정이다. `sim.cup_codes`는 동일한 13개 시각 묶음을 이용해 교류 간섭 실험을 다시 실행한다. 난수 시드와 판독 파일 열은 모듈에서 확인할 수 있다.
- `python -m cad.cup_pack "$work/geometry"`는 조립체 66개를 STEP으로 쓴 후 다시 열고 간섭과 이송 공간을 계산한다. STEP 파일 이름 머리의 작성 시각은 실행할 때 달라진다. 두 GLB의 길이 단위는 m이다. 마지막 렌더링 명령은 `optics/views.txt`의 일곱 구도에만 필요하다.
- 전체 저장소에서 web 폴더의 `npx vitest run tests/web/cups.test.ts`는 두 전압 파일, 전위 지도 46개, 두 관의 기구, 최적해의 상·하한, 교류 대조 계수를 Python 계산과 비교한다.

### 두 관에서 같은 시각의 전하를 따로 읽는 전극

앞의 유리관 속 전극과 같은 환경을 쓴다. `rail/stroke.json`과 고정된 방울 형상이 이미 들어 있어 `core`의 계산 결과를 다시 만들 필요는 없다.

```sh
python scripts/rebuild.py "$work" stagger --jobs 2
python -m pytest tests/sim/test_stagger.py
python scripts/rebuild.py "$work" sources render --models stagger
```

- `sim.stagger_runs`는 234개 설계 끝점, 122개 이동 자세와 검산용 144개 조건에서 중복을 지워 480개 해를 `$work/stagger`에 기록한다. 전극 A는 y가 양수인 관, B는 y가 음수인 관이다. `metal-stagger-audit.csv`의 left_mm와 right_mm는 각각 A와 B에 노출된 부분의 중심 x다. test_A_pC, test_B_pC는 방울 중심 x가 +30 mm일 때 −9~+1 mm에서 양수, +1~+11 mm에서 음수인 예시의 값이다. 미기입 칸은 평가하지 않은 조건이다.
- `sim.stagger_report`가 만드는 `kernels` 표의 release_from_mm는 1 mm 칸이 시작할 때의 방울 중심 x다. `A_on_B_pC`는 B가 든 두 번째 관에 1 µC/m²를 남긴 경우, 방울 전위를 0으로 놓았을 때 A가 읽는 값이다. 방울을 띄우면 B_A × (방울 전하 + 두 관의 drop 항 합)을 더한다. 이 B_A는 첫 채널의 결합 용량과 방울 자체 용량의 비다. 처음 방울 전하가 0이 아니면 출발 값도 뺀다. `direct` 표는 출발을 빼기 전이며 opposite에서만 초기 +40 pC를 쓴다. `blind`는 양끝의 차와 순전하가 모두 0인 무늬를 만든 뒤 적분 간격과 격자를 바꿔 직접 계산한 값이다. 표의 peak는 원래 61개 위치의 최대 절댓값이다.
- `sim.stagger_collar`가 독립된 금속 비교체 28건을 계산한다. `sim.stagger_readout`은 5개 속도, 두 표면과 네 분포에서 순차 판독 위상을 16개씩 바꾼다. `metal-stagger-{soda,af}-{pair,flat,rails,miss}.csv`에서 시간 t_s는 초, 채널은 A와 B, out_V는 공통 기준을 뺀 반전 출력 그대로다. `--spice /실행파일/경로/ngspice`를 첫 줄 끝에 붙이면 가운데 위치의 정전용량으로 고정한 두 경우를 독립 계산한다. 생략하면 .cir 두 개만 새로 만들고 기존 spice 표는 갱신하지 않는다.
- `cad.core_pack --stagger`가 고체 18개의 접촉과 형상을 검토한 뒤 두 GLB와 STEP을 쓴다. Blender Cycles로 네 시점을 다시 만들 때는 같은 작업 폴더 안의 삼각형 자료를 쓴다. `tests/web/stagger.test.ts`는 전극 배치·부호·입력 오류·회로의 단위·GLB와 CSV의 일치를 확인한다.

### 전반사로 유리 표면의 전하와 잔막 읽기

```sh
python scripts/rebuild.py "$work" tilt --jobs 3
python -m pytest tests/sim/test_tilt.py
python scripts/rebuild.py "$work" render --models tilt
```

첫 줄은 NumPy·SciPy와 CadQuery·trimesh로 계산표 27개, 웹 입력 11개, 교정대 STEP·GLB와 인쇄용 SVG를 만든다. 이전 단계의 생성 파일이나 액체금속은 필요 없다. 세 번째 줄은 같은 작업 폴더에서 Blender Cycles로 다섯 장면을 만든다. 이 입체도에는 부품과 광축 표시가 들어간다. 편광과 이온 이동에 따른 신호는 다음의 별도 계산으로 재현한다.

- `sim/tilt_cell.py`는 전위와 회전, 양·음 이온 수송을 x–z 단면에서 SI 단위로 푼다. `tilt_runs`의 단일 통과 기본값과 `tilt_paths`의 반사 기본값은 시료 두께가 각각 100, 155 µm다. `metal-tilt-state.csv`의 전기장은 kV/m, 각도는 도, 시각은 ms, 간격은 µm다. `tilt_checks`가 초기 변화율을 독립 계산한다.
- `tilt_decode`와 `tilt_modal`은 주기 1.8 mm에 9점인 입력으로 광선과 파동을 비교한다. 밝기 `left`와 `right`는 0~1, 반차 `half_pp`는 %p, 전하 밀도는 µC/m²다. `tilt_null`은 교정판의 9줄 또는 18줄 전압, `tilt_dose`는 교정 반복 및 잡음 표를 쓴다. 이동 지령은 ms, V다. 정해진 씨앗으로 난수를 생성한다. 촬영 횟수는 독립 반복 가정이다.
- `tilt_skin`과 `tilt_rows`는 무전하를 포함한 네 입력과 아홉 잔막을 조합한다. `metal-tilt-basis.csv`의 처음 아홉 수치 열은 %p/(µC/m²), 다음 27열은 %p/nm다. `tests/web/tilt.test.ts`는 TypeScript 역변환, 잘못된 CSV의 거부, 두 줄 동시 복원과 Python 기준값을 대조한다. 7자리로 저장한 밝기의 반올림 차이가 있다.
- `cad/tilt_pack.py`는 mm 단위 STEP을 다시 열고 교집합과 틈, m 단위 GLB의 닫힌 면과 체적을 확인한다. STEP 생성 시각은 매번 바뀐다. `sim/tilt_bench.py`의 렌즈는 얇은 렌즈이며 출력한 센서 기울기는 실제 렌즈와 센서의 조합으로 시험해야 한다. SVG의 100 mm 선으로 출력 배율을 확인한다.

### 실리콘 오일의 용존 산소

`python scripts/rebuild.py "$work" oxygen --jobs 3`을 실행한다. `turn`과 같은 무전하 방울의 반지름과 시간별 틈에서 시작한다. 외부 자료를 다시 받을 필요가 없다. `sim/oxygen_report.py`는 상태를 `$work/oxygen/separation.npz`에 저장하고 `sim/oil_oxygen.py`로 52가지 전달 문제를 푼다. 길이는 µm, 시간은 s, 확산계수는 µm²/s, 속도 상수는 µm/s다. rate가 빈 칸이면 흡수 경계다. 용존량은 신에츠 KF-96 시험자료 28쪽 그림 28의 분젠 계수 0.28, 산소 분압 0.2095 atm, 기준 몰부피 22.414 L/mol에서 구한다. 공기 기포로 추정한 확산계수를 산소 단독의 값으로 바꿀 때 생기는 오차는 별도다.

- `metal-oxygen-film.csv`의 stock은 처음 틈의 평균 두께, depth는 같은 산소량을 처음 농도로 담을 기름의 두께, nm은 전량이 Ga₂O₃가 될 때의 환산량, error는 전체 초기 재고 대비 수지 오차다. static이면 형상을 고정하고 external은 유입부 농도 비율이다. 2초 이후 결과는 격자와 바깥 공급 조건 변화에 민감하다.
- `oil-oxygen.json`의 offset에서 `metal-oxygen.bin`을 읽는다. 경우별 처음 52시각, 유리에서 금속 쪽으로 두께 비율을 등분한 12층, 중심 반경 924.494415 µm에서 좌우 100 µm까지 201점 순으로 쌓았다. 1바이트를 255로 나누면 초기 대비 농도다. offset이 음수이면 수렴 검사용 표만 있다.
- `sim/oxygen_pull.py`는 원래 전하량을 고정하고 전기장, 틈의 유동, 용존 산소 순으로 전달한다. 역방향 화학 피드백은 포함하지 않는다. `oil-pull.json`과 `metal-oxygen-pull.csv`는 각자 같은 격자의 0 pC와 비교한다. 최소 틈 0.1 µm 이후 값은 비워 둔다.
- `tests/sim/test_oxygen.py`는 무반응 보존, 유한 반응 상한 및 고정한 틈의 독립 급수해를 확인한다. `tests/web/oxygen.test.ts`는 모든 지도의 오프셋과 전하가 바꾼 공급량을 확인한다.

## 이전 적층형·고체 셀 재현

R1·R2는 초기 CAD와 같은 Arial 글꼴이 필요하다. 글꼴 파일은 배포하지 않는다. 글꼴을 대체하면 전극 치수와 가림이 달라질 수 있어 배포한 STEP과 대조한다.

```sh
python sim/validate.py --verbose
python sim/validate_glow.py --verbose
python sim/review.py
python sim/field.py
python cad/electrodes.py
python sim/sightline.py
python sim/strokes.py
python cad/insert_r4.py
python cad/mesh_groups.py
python cad/starter.py
python sim/refraction.py
python sim/screen_shift.py
python -m pytest tests/sim -q
```

저장소 또는 압축을 푼 폴더의 최상위에서 실행한다. 같은 이름의 수치와 도면은 갱신된다. 개별 도면을 보존하려면 별도 폴더에 복사해 둔다.

| 코드 | 출력과 검산 |
|---|---|
| sim/review.py | web/app/lab/evidence.json. sim/nist_data.py의 표 41점, 로그 보간 계수와 최소점, 배선 최적화, 오차를 둔 평면 근사, 외부 아르곤 표식 8점. [그림 4](https://arxiv.org/pdf/2511.23108v1#page=8)의 d=2 cm 두 계열에서 읽은 수치로, mbar 필드의 단위는 mbar·cm다. |
| sim/field.py | field.json과 sweep.json. 두께 0.2 mm 전극의 2D 전위 문제를 풀고 부유 전극의 순전하, 상호성, 전하 보존을 검사한다. 0.10 mm 간격으로 66개 배치를 계산하고 고른 8개를 0.05 mm로 재검사한다. |
| cad/electrodes.py | web/public/lab/electrodes-r1 및 r2 STEP·STL·CSV. 각 전극이 유효한 단일 솔리드인지, 다시 읽은 STEP의 모든 쌍에서 최소 간격이 일치하는지 검사한다. |
| sim/sightline.py | optical.json. STEP 형상을 평행 투영한 정면 가림 최적화와 ±15° 비교. 전압 예측에 쓰지 않는다. |
| sim/strokes.py | strokes.json, glyphs.json, r3.svg. 탐색 시드 1248, 조립 오차 시드 2659. 평면 시편의 노출률이며 관벽을 생략한다. |
| cad/insert_r4.py | R4와 R4C STEP·STL·CSV. 망 폭과 연결 탭을 반영하고 내경 22 mm의 원통과 최단 거리를 재검사한다. 원통, 용접부와 지지대가 STEP에 들어가지는 않는다. |
| cad/mesh_groups.py | parts.json과 sparse.json. 두 STL에서 꼭짓점을 공유하는 연결 성분을 찾아 층과 핀을 할당한다. STL을 교체하면 이 단계도 다시 실행한다. |
| sim/refraction.py | refraction.json. R4 판의 외곽선으로 7개 시야각을 계산한다. 두 원통면에서 스넬 굴절과 비편광 프레넬 투과를 적용한다. 60 및 100 px/mm 결과의 최대 차이를 출력한다. |
| sim/screen_shift.py | comparison.json과 r4-ab.svg, r4-ac.svg. 망 이동 625개를 7개 각도에서 비교한 뒤 별도 6개 각도에서 검사한다. 기본형 A와 가로살을 줄인 C를 12개 추가 각도에서 비교한다. |
| cad/starter.py | electrodes-s0 및 s1 STEP·STL·CSV, s0.json과 s1.json. 네 부품의 연속성, 여섯 쌍의 금속 최단거리, 원통 여유를 확인한다. K는 이웃 음극의 끝단만 재현한다. 상단과 하단은 자유단이다. |

### 자국과 세 판의 검산

- `patch`는 정사각형에 남긴 100 pC를 기준으로 정전 에너지를 두 방법으로 검산한다. 전하량을 k배로 바꾸면 전압은 k배, 에너지는 k²배다. 95 pC와 100 pC 비교, 20 Torr와 40 Torr 비교, 총량 고정과 처음 생성량 고정이 섞이지 않도록 `metal-patch-gas.csv`에서 group·id·p·q·total·fixed를 함께 본다. 전자가 한 세대에 남기는 효과를 계산한 189조건의 출발 전자는 1,666,840개다.
- `reader`는 주어진 전하가 이미 있을 때의 측정 문제를 푼다. 기체 충돌이나 재료의 실제 대전량을 예측하지 않는다. 5·2·1·0.4 mm 공기층의 파일 이름은 reader, reader-medium, reader-near, reader-thin 순이다. `geometry`의 STEP은 조립 검토용이다. Blender에서 `--models reader`로 기본 틈의 기판, 창과 틀을 볼 수 있다. `sources`의 조명과 목재가 필요하다.
- `sim/track_reader.py`는 전극에 유도된 양을 경계면 전기 변위와 가중 전위로 따로 계산한다. `sim/reader_check.py`는 전하 세 변수를 비율 좌표로 바꿔 56개 문제를 다시 푼다. `sim/reader_design.py`는 528개 기준 조건에서 가장 근접한 반대 가설을 찾는다. `sim/reader_audit.py`는 판 간격, 읽은 위치, 시간 평균과 격자를 다르게 넣어 36개 입력을 만든다. 웹의 `gallium/reader/model.ts`는 원래 좌표의 다면체 꼭짓점만 사용한다.
- 재계산 뒤 생성되는 날짜와 CAD 파일 내부 식별자, 삼각형 순서, 최대 편차가 작은 부동소수점 반올림은 실행 환경에 따라 다를 수 있다. 데이터 확인에는 인쇄 날짜 대신 치수·면적·체적, 전하 보존, 각 가설의 판정과 검산 구간을 쓴다. 수치 오차와 측정 오차를 합쳐 같은 숫자로 쓰지 않는다.

## 웹 모형

연구 ZIP에는 실험 계산에 쓰인 TypeScript 원본과 해당 테스트가 들어 있다. 웹의 라우트, 전체 UI와 패키지 설정은 [저장소](https://github.com/Wongyu-Shin/neo-nixietube)에 있다. 저장소에서 `cd web && npm ci && ./node_modules/.bin/vitest run`으로 계산 검사를 실행한다. `app/discharge/model.ts`는 기체 증폭, 양전하층, 배선, 평판 역산, 시간 지연을 다룬다. `app/nixie/spacing.ts`는 제작 오차가 있는 탭 간격을 계산한다. `app/barometric`의 pulse와 flashes는 첫 방전의 에너지, 광검출 및 반전 시간 대조에 쓰인다. `app/action-plan/trials.ts`는 판독과 전문 시험의 입력 규칙, 누락과 중단 처리 기준을 담는다.

## 적층형과 구리 셀의 Cycles 장면

Blender 5.0.1과 cwebp로 실행했다. 인자는 장면, 이미지 높이, 최대 샘플 수, 숫자, 방위각 순이다. 아래 예는 설정을 바꿔 다시 계산하기 위한 것이다. 소등은 숫자 -1로 지정한다.

```sh
blender -b --factory-startup -P optics/studio.py -- nixie 1200 96 8 8
blender -b --factory-startup -P optics/studio.py -- baro 1200 96 8 62
blender -b --factory-startup -P optics/studio.py -- insert 1000 64 8 49
blender -b --factory-startup -P optics/studio.py -- split 1000 64 8 49
blender -b --factory-startup -P optics/studio.py -- mask 820 48 8 14
blender -b --factory-startup -P optics/studio.py -- r4 1280 96 8 8
blender -b --factory-startup -P optics/studio.py -- r4c 1280 96 8 8
for revision in s0 s1; do
  blender -b --factory-startup --python-exit-code 1 -P optics/studio.py -- "$revision" 1120 80 8 153
  cwebp -q 95 "web/public/optics/$revision-8-153.png" -o "web/public/optics/$revision-8-153.webp"
done
for scene in nixie baro; do
  blender -b --factory-startup --python-exit-code 1 -P optics/studio.py -- "$scene" 900 48 8 8 glb
  blender -b --factory-startup --python-exit-code 1 -P optics/studio.py -- "$scene" 900 48 8 8 orbit
done
cwebp -q 94 web/public/optics/r4-8-8.png -o web/public/optics/r4-8-8.webp
```

이전 nixie 형상은 1 mm 피치의 원형 선재와 벌집 망으로 만든 기준 모델이다. insert, split, r4, r4c는 각각 재검사한 R1, R2, R4, R4C의 STL을 읽는다. mask는 R3 인쇄 중심선과 같은 좌표를 쓴다. R4의 원통은 개방형 검토용 슬리브다.

좌표 한 단위는 1 mm다. 붕규산 유리 참고 굴절률은 1.4714 또는 1.48015이며 환경광, 표면 거칠기, 네온 체적 발광 두께, 구리 셀의 두 전하 근방 방출 분포와 광량은 가정이다. 구리 장면은 정지한 한 순간을 구성했다. 궤적과 방전 발생률은 계산하지 않았다. Cycles의 경로 추적, AgX와 렌즈 번짐을 사용했다. 표시된 RGB, 광량과 금속의 후광을 실측한 값으로 해석하지 않는다.

3D 관찰실의 GLB는 미터 단위로 내보낸다. 웹에서는 길이를 1,000배 해 다시 mm로 읽는다. `optics/studio.py`에 정의한 면광원, 전극 번호와 전하 좌표는 GLB 노드 속성에 기록된다. `web/app/viewer/scene.ts`는 이를 읽어 금속과 전극을 먼저 그린다. 셀은 먼저 보이는 불투명한 물체까지 광선을 따라 발광을 누적한다. 마지막으로 `shaders.ts`가 직선 벽의 두 경계에서 굴절시킨 광선을 내부 영상에 투영한다. 시야 밖의 반사, 유리 끝단, 다중 반사와 체적 발광은 같은 각도의 Cycles 결과로 비교한다. GLB만 여는 일반 프로그램은 웹의 체적 셰이더를 실행하지 않는다.

## 물리 시편의 한계

기계 간격은 전기 절연, 고온 변형, 공정 수율과 무관한 명목값이다. R4의 전극별 핀 번호는 R2와 다르다. 각 도면에 딸린 CSV를 사용한다. 평면 숫자판은 화면과 100% 크기 필름에서, 흐름은 기포 또는 물방울에서 시작한다. 구리 셀을 모사하는 잔광 실험은 별도 절연 케이스의 micro:bit V2를 이용한다. USB 보드 코드는 MicroPython용이며 단위 시험은 센서 입력을 모의한다. 액체 합금, 가스, 진공, 유리 가공과 고전압 작업 및 실제 기밀·광도·안전 시험은 전문 시설에 별도로 검토를 요청한다.
