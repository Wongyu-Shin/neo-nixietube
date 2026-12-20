# Neo Nixie Lab 홈페이지

루트 [README](../README.md)에 전체 연구 구성과 확인된 한계를, [REPRODUCE](../REPRODUCE.md)에 수치와 광학 장면을 다시 만드는 순서를 기록했다. 웹 앱은 Next.js 16의 정적 내보내기를 사용한다.

```sh
npm ci
npm run dev -- --hostname 127.0.0.1 --port 4176
```

- `app/lab`에는 기체 표 보간, 광학 및 전극 비교, 예산과 로컬 관찰 도구가 있다. 계산 결과 JSON은 Python 생성기를 통해 갱신한다.
- `public/lab`은 STEP·STL·CSV와 실험 파일, `public/optics`는 Blender 장면의 GLB와 광선 추적 WebP 파일이다. 도면을 갱신할 때 3D 뷰어의 parts.json도 다시 생성한다.
- `app/viewer`는 WebGL 2 실시간 3D와 각도별 Cycles 화면을 제공한다. 기기가 부동소수점 컬러 버퍼를 지원하지 않을 때도 36개 시점을 볼 수 있다.
- `app/discharge`는 기체 방전 계산, `app/nixie`는 S0·S1 탭과 전극 검토, `app/barometric`은 첫 방전과 광검출, `app/action-plan`은 단계별 시험표를 다룬다.
- `app/archive`와 이전 MDX 경로는 4월 보관본이다. 이전 제작안의 권고와 12월 재검토가 충돌하면 후자를 따른다.
- 변경 후 `./node_modules/.bin/vitest run`, `./node_modules/.bin/tsc --noEmit`, `npm run build`를 실행한다. `out`을 HTTP 서버로 열어야 경로와 로컬 기록이 정상 작동한다.
- GitHub Pages용 빌드는 `NEXT_PUBLIC_BASE_PATH=/neo-nixietube npm run build`를 쓴다. 위키는 빌드 시 저장소의 `harness/wiki`에서 읽는다.
