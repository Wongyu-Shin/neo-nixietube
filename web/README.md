# Neo Nixie Lab 홈페이지

루트 [README](../README.md)에 전체 연구 구성과 확인된 한계를, [REPRODUCE](../REPRODUCE.md)에 수치와 광학 장면을 다시 만드는 순서를 기록했다. 웹 앱은 Next.js 16의 정적 내보내기를 사용한다.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 4176
```

- `app/lab`에는 기체 표 보간, 광학 및 전극 비교, 예산과 로컬 관찰 도구가 있다. 계산 결과 JSON은 Python 생성기를 통해 갱신한다.
- `public/lab`은 STEP·STL·CSV와 실험 파일, `public/optics`는 Blender 장면의 GLB와 광선 추적 WebP 파일이다. 도면을 갱신할 때 3D 뷰어의 parts.json도 다시 생성한다.
- `app/viewer`는 관찰실이다. 적층형과 구리 셀은 각 36개 시점을 쓴다. `app/study`에서 모형 17종을 공유한다. WebGL 2로 회전·분리하거나 장면별 광선 추적 결과를 골라 볼 수 있다. GLB의 부품 그룹과 별도 바이너리의 단위는 `study/engine.ts`, `study/loft.ts`, `study/emission.ts`, `study/flare.ts`, `study/ringGaps.ts`에 대응한다.
- `app/planar`는 평면 숫자판의 가림, 고정구, 실물 크기 판독 시험, 열전자원 가설을 다룬다. `app/gallium`은 접촉과 대전, 광학 측정, 누설, 기체 증폭, 양면 판독과 건식 막을 다룬다. `gallium/patch`에서 짧은 자국을 떠난 뒤의 에너지와 전자 증폭, `gallium/reader`에서 전극 세 장으로 측정한 신호의 역산과 오차를 비교한다. `app/prism`은 집에서 기포와 물방울로 반사와 흐름을 시험하는 방법을 담았다.
- `app/gallium/Diagnosis.tsx`는 관찰한 현상에 맞춰 실험을 안내한다. `oxide`에서 사진을 처리하고 `induction`에서 두 전극을 비교한다. `rings`에서 원판과 고리의 신호를 역산하고 `release`에서 같은 판독에 섞인 경과 시간을 구한다. `rim`은 모서리 감도, `balance`는 전극 조합의 반례와 판별 오차, `voltage`는 신호가 작을 때의 기체 전위차를 다룬다. `rim-map-*.bin`은 금속 경계부터 기체 쪽으로 잰 거리와 높이를 비균일 격자에 담는다. `rings.bin`의 27가지 옆면은 시점마다 접촉 경계와 맞아야 한다. `pulse`의 3D 구간별 광원은 `public/optics/pulse.bin`을 읽는다. `flash`의 입사량 분포는 `photons.bin`의 136개 화면과 `flash.json`의 축척을 함께 쓴다. 경로를 변경하면 기본 경로와 저장소 하위 경로에서 둘 다 확인한다.
- `app/gallium/shell`은 유리 밖 원판 두 개와 액체금속 사이의 전기장을 다룬다. `Scope.tsx`에서 광선 추적 시점과 GLB의 자유 회전, `surface.ts`의 압력 수치를 비교한다. `retention.ts`는 벽 자국의 전하 비와 가로 힘의 반전 조건을 잇는다. `budget.ts`의 용량·누설 비교와 `triplet.ts`의 세 위치 판독은 일부 입력에서 결론이 바뀐다. `ledger.ts`에 열 이름·행 수·필터를 등록한다. 새 표를 추가할 때 원본 CSV와 ZIP 목록, `tests/web/shell.test.ts`도 확인한다.
- `app/gallium/bowl`은 두 거울과 회전식 홈을 다룬다. `geometry.ts`는 공개 영상에서 얻은 한 방울의 기하, `viewer.ts`는 GLB와 WebGL 회전, `frames.ts`는 NBL1 형식의 광선 추적 프레임을 맡는다. `sheet.ts`는 A4 가림판의 기기 내 사진, `ink.ts`는 렌더한 두 각도의 타원, `pairing.ts`는 두 운동의 CSV를 처리한다. `tests/web/bowl.test.ts`는 Next.js 의존성인 sharp로 판독할 이미지와 각도·오차를 대조한다.
- `app/gallium/glass`는 접촉대전 근거를 재료, 움직임, 관찰량으로 분류한다. 필터의 빈 결과는 해당 표에서 조건이 일치하는 행이 없다는 뜻이다. `glass/model.ts`의 수치는 원인이 다른 판독값을 비교하는 가상 예다.
- `app/gallium/split`은 외부 전극을 이용한 금속 분리, `posts`는 기계적·전기적 영향, `twins`는 첫 세대의 증폭과 이후의 귀환을 맡는다. `study/liquid.ts`의 경로는 CAD와 같은 중심선으로 움직인다. `ammeter`는 작은 전압을 유지하고 `loop`는 다시 거두는 실험이다. 4열 또는 13열 CSV의 계산 전체는 브라우저 안에서 한다. `tests/web/split.test.ts`는 전기장과 증폭기, 교정 후의 오차 구간을 독립 계산과 비교한다.
- `app/gallium/ratio`는 아래 원판과 고리의 용량 기록에서 금속이 물러난 최소 폭을 계산한다. `ratio-load.bin`의 1,862개 조건에 대한 단자 오차와 무신호 상한은 `tests/web/ratio.test.ts`에서 파이썬의 모든 쌍 비교와 대조한다. 옆면 비교의 기준 자료는 `ratio-shapes.json`이다.
- `app/gallium/edge`는 옆면에서 입사한 광선과 편광 측정치에 대응하는 방울 반지름 구간을 그린다. `study/edgePath.ts`의 광선을 관찰실에서도 쓴다. `focus`는 원통 렌즈로 모은 빛의 양과 노출 시간을 `edge/light.ts`에서 전하 오차로 환산한다. 원시값을 붙여 넣으면 브라우저에서만 계산한다.
- `app/gallium/board`는 유리 밖 감지 기판의 두 가지 배선 파일, 실물 크기 종이 모형, 휨과 전하의 상하한을 다룬다. `balance/intervals.ts`를 두 페이지가 공유한다. 3D 부품과 도금 구멍 이름은 `optics/board.py`와 맞춘다.
- 관찰 기록 파일과 광학 PGM은 브라우저에서 읽는다. 길이·순서·부호·결측·단위를 확인한다. 기포 기록은 내보내기 전에 페이지를 벗어나면 사라진다. `app/action-plan/kits.ts`에서 예산과 측정 기록의 입력 조건을 확인한다.
- `app/discharge`는 기체 방전 계산, `app/nixie`는 S0·S1 탭과 전극 검토, `app/barometric`은 첫 방전과 광검출, `app/action-plan`은 단계별 시험표를 다룬다.
- `app/archive`와 이전 MDX 경로는 4월 보관본이다. 이전 제작안의 권고와 12월 재검토가 충돌하면 후자를 따른다.
- 변경 후 `./node_modules/.bin/vitest run`, `./node_modules/.bin/tsc --noEmit`, `npm run build`를 실행한다. `out`을 HTTP 서버로 열어야 경로와 로컬 기록이 정상 작동한다.
- GitHub Pages용 빌드는 `NEXT_PUBLIC_BASE_PATH=/neo-nixietube npm run build`를 쓴다. 위키는 빌드 시 저장소의 `harness/wiki`에서 읽는다.
