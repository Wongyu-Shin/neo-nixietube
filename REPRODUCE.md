# 연구 계산 재현

일반적인 웹 열람에는 Python과 Blender가 필요 없다. 이 문서는 수치와 형상을 바꾸고 다시 검증할 때 사용한다. 연구 ZIP은 이 순서를 실행할 수 있는 소스 묶음이며 홈페이지 전체를 포함하지 않는다.

## 실행 환경

macOS에서 Python 3.13, NumPy 2.4.3, SciPy 1.17.1, Pillow 12.1.1, CadQuery 2.7.0, Shapely 2.1.2로 계산했다. 별도 가상환경을 권장한다. R1·R2는 초기 CAD와 같은 Arial 글꼴이 필요하다. 글꼴 파일은 배포하지 않는다. 글꼴 대체가 일어나면 전극 치수와 가림이 달라질 수 있어 배포한 STEP과 대조해야 한다.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install numpy==2.4.3 scipy==1.17.1 pillow==12.1.1 cadquery==2.7.0 shapely==2.1.2 pytest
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

## 웹 모형

연구 ZIP에는 실험 계산에 쓰인 TypeScript 원본과 해당 테스트가 들어 있다. 웹의 라우트, 전체 UI와 패키지 설정은 [저장소](https://github.com/Wongyu-Shin/neo-nixietube)에 있다. 저장소에서 `cd web && npm ci && ./node_modules/.bin/vitest run`으로 계산 검사를 실행한다. `app/discharge/model.ts`는 기체 증폭, 양전하층, 배선, 평판 역산, 시간 지연을 다룬다. `app/nixie/spacing.ts`는 제작 오차가 있는 탭 간격을 계산한다. `app/barometric`의 pulse와 flashes는 첫 방전의 에너지, 광검출 및 반전 시간 대조에 쓰인다. `app/action-plan/trials.ts`는 판독과 전문 시험의 입력 규칙, 누락과 중단 처리 기준을 담는다.

## Cycles 광학 장면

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

홈의 nixie 형상은 1 mm 피치의 원형 선재와 벌집 망으로 만든 기준 모델이다. insert, split, r4, r4c는 각각 재검사한 R1, R2, R4, R4C의 STL을 읽는다. mask는 R3 인쇄 중심선과 같은 좌표를 쓴다. R4의 원통은 개방형 검토용 슬리브다.

좌표 한 단위는 1 mm다. 붕규산 유리 참고 굴절률은 1.4714 또는 1.48015이며 환경광, 표면 거칠기, 네온 체적 발광 두께, 구리 셀의 두 전하 근방 방출 분포와 광량은 가정이다. 구리 장면은 정지한 한 순간을 구성했다. 궤적과 방전 발생률은 계산하지 않았다. Cycles의 경로 추적, AgX와 렌즈 번짐을 사용했다. 표시된 RGB, 광량과 금속의 후광을 실측한 값으로 해석하지 않는다.

3D 관찰실의 GLB는 미터 단위로 내보낸다. 웹에서는 길이를 1,000배 해 다시 mm로 읽는다. `optics/studio.py`에 정의한 면광원, 전극 번호와 전하 좌표는 GLB 노드 속성에 기록된다. `web/app/viewer/scene.ts`는 이를 읽어 금속과 전극을 먼저 그린다. 셀은 먼저 보이는 불투명한 물체까지 광선을 따라 발광을 누적한다. 마지막으로 `shaders.ts`가 직선 벽의 두 경계에서 굴절시킨 광선을 내부 영상에 투영한다. 시야 밖의 반사, 유리 끝단, 다중 반사와 체적 발광은 같은 각도의 Cycles 결과로 비교한다. GLB만 여는 일반 프로그램은 웹의 체적 셰이더를 실행하지 않는다.

## 물리 시편의 한계

기계 간격은 전기 절연, 고온 변형, 공정 수율과 무관한 명목값이다. R4의 전극별 핀 번호는 R2와 다르다. 각 도면에 딸린 CSV를 사용한다. 최초 시험은 화면이나 100% 크기 필름, 별도 절연 케이스의 micro:bit V2를 이용한다. USB 보드 코드는 MicroPython용이며 단위 시험은 센서 입력을 모의한다. 가스, 진공, 유리, 고전압 작업과 실제 기밀·광도·안전 시험은 전문 시설에 별도로 검토를 요청한다.
