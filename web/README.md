# 연구 홈페이지

현재 공개 앱은 [workshop/app](workshop/app/)입니다. 원본 도면과 영상이 저장소에 있어 웹 빌드에는 Blender나 Python 수치 계산 환경이 필요하지 않습니다. 계산 자료를 바꾸려면 [재현 절차](../workshop/README.md)를 따릅니다.

## 실행

`web` 폴더에서 실행합니다. 배포와 같은 하위 경로를 쓰려면 설정을 빌드와 미리 보기에 모두 적용하세요.

```sh
npm ci
export NEXT_PUBLIC_BASE_PATH=/neo-nixietube
npm run test:workshop
npm run build
python3 ../workshop/tests/verify_site.py
npm start
```

[미리 보기](http://127.0.0.1:4209/neo-nixietube/)는 정적 내보내기, 디렉터리 경로, 404와 영상 구간 요청을 검사하는 로컬 서버입니다. 개발 중에는 같은 환경 변수로 `npm run dev`를 실행합니다. 루트에서 서비스할 때는 환경 변수를 비운 뒤 다시 빌드합니다.

## 변경과 검사

- [paths.ts](workshop/app/paths.ts)가 파일 URL에 경로 접두어를 붙입니다. Next 링크는 설정한 접두어를 자동으로 사용합니다.
- [맨유리와 갈륨 합금](workshop/app/fountain/contact/)은 논문 보충 자료, 접촉 면적, 전극 응답과 방전 조건을 분리합니다. [두 채널 검사](workshop/tests/contact.test.ts)에서 예제 파형의 부호와 교정, 입력 누락, 형상 선택을 확인합니다. [전하 상자](workshop/app/fountain/contact/pail/)의 [검사](workshop/tests/pail.test.ts)는 두 방향 교정, 배경 변화, 누설과 국내 확인액을 대조합니다. 전압과 CSV는 브라우저 안에서만 읽습니다.
- [app/data](workshop/app/data/)의 표는 계산기 입력입니다. 사용자의 사진과 [네 전극의 CSV](workshop/app/fountain/orbit/readout.ts)는 브라우저 안에서 읽습니다. [측정 도구](workshop/tests/instruments.test.ts), [둘레 방향 구동과 전하 판독](workshop/tests/orbit.test.ts), [좌우 구동과 3D 좌표 검사](workshop/tests/rock.test.ts), [바닥 코일 판독 테스트](workshop/tests/poles.test.ts), [진자 판독 테스트](workshop/tests/swing.test.ts)와 [접촉선 판독 테스트](workshop/tests/wall.test.ts)는 실제 배포에 쓰는 예제 파일을 다시 판독합니다.
- [동전 시험](workshop/app/fountain/coin/)은 위판과 코일의 실측값, COIN1의 Q부터 U까지 다섯 묶음, 합금과 동전의 비교를 다룹니다. [검사](workshop/tests/coin.test.ts)는 예제와 오판 사례, 순서와 기준 전압 오류, 회로 전체와 시편 각각의 손실을 대조합니다.
- [USB 코일 시험](workshop/app/fountain/probe/)은 3D 모형과 높이 계산, 네 위치의 자유 진동 기록을 연결합니다. [판독기 검사](workshop/tests/probe.test.ts)는 공개 파일을 처음부터 읽고 위치 뒤바뀜, 신호 누락, 잘못된 단자 연결, 배선에 의한 오판과 미확정 비용을 검사합니다.
- [외병과 내컵](workshop/app/fountain/bottle/)은 종이 도안과 3D의 치수, 실측값 입력, 작은 컵의 접촉선, 받침 방열, 고무 고리 투과를 구분합니다. [계산기 검사](workshop/tests/bottle.test.ts)에서 종이 모형의 통과·회수 위치, 가격 합산, 기체 보관 실험과 산소 수지식을 대조합니다.
- [내벽과 권선 손실](workshop/app/fountain/liner/)은 여섯 재료와 접촉선 분포, 종이 맞춤과 열수지를 비교합니다. [수치 대조](workshop/tests/liner.test.ts)는 두 바퀴에서 멎는 위치와 처음 전류에서의 추가 열을 확인합니다.
- 세로 원통의 [안지름](workshop/tests/gauge.test.ts)은 세 수위와 반복 측정에서 한 단면이 가능한지 확인합니다. [한 겹](workshop/tests/cup.test.ts)과 [두 겹](workshop/tests/single.test.ts)은 바닥 위치, 전력과 견적을 따로 검사합니다. [두 띠](workshop/tests/sectors.test.ts)는 표면의 사인 성분까지 읽어 거울 방향을 대조합니다. [광원 위치](workshop/tests/studio.test.ts)는 두 HDR 환경에서 확인합니다.
- [viewer.ts](workshop/app/viewer.ts)는 GLB를 불러와 층을 벌리고, 계산한 높이로 액면을 갱신합니다. 영상을 다시 만들 때는 [광선 추적 절차](../workshop/README.md#장면과-영상)를 따릅니다.
- GitHub Actions는 [배포 설정](../.github/workflows/deploy.yml)에 따라 `main`에서 정적 파일과 링크를 검사하고 `web/workshop/out`만 내보냅니다. 이전 `web/app`과 `web/public` 전체를 섞지 않습니다. 기존 폴더에서 가져오는 글꼴은 별도로 사용권을 포함합니다.
