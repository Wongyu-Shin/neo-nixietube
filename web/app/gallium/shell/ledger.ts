export const catalogue = [
  {
    key: "guard",
    link: "wall",
    title: "경계에서 부호와 표면 복원력",
    query: "q=90 ratio=-0.45",
    fields: ["order", "ratio", "k", "k400", "e"],
    notes: "k와 k400은 연결 상태와 바깥 400 fF를 더한 강성(µN/m), e는 복원력 비입니다.",
    count: 36,
    size: 22,
  },
  {
    key: "fraction",
    link: "wall",
    title: "유리와 방울의 전하 비",
    query: "q=90 glass=4.6 sd=1.25 order=36",
    fields: ["ratio", "g", "k", "k400", "room"],
    notes: "ratio는 벽/방울 전하 비, g는 pC/mm, k와 k400은 µN/m, room은 µm입니다.",
    count: 516,
    size: 22,
  },
  {
    key: "window",
    link: "cover",
    title: "자국 폭과 유리의 양 끝",
    query: "q=100 gap=0.048 order=36",
    fields: ["glass", "t", "sd", "room", "k400"],
    notes: "t와 sd는 mm, room은 µm입니다.",
    count: 236,
    size: 19,
  },
  {
    key: "stock",
    link: "cover",
    title: "판매 두께를 참고한 평판",
    query: "gap=0.048 q=100",
    fields: ["glass", "t", "room", "e", "k400"],
    notes: "glass는 상대 유전율, t는 mm입니다.",
    count: 344,
    size: 19,
  },
  {
    key: "layouts",
    link: "cover",
    title: "같은 전극의 곡면과 평판",
    query: "order=60",
    fields: ["tag", "t", "h", "room", "eta"],
    notes: "h와 room은 µm, eta는 기준 강성에 대한 변화 비율입니다.",
    count: 24,
    size: 37,
  },
  {
    key: "one",
    link: "cover",
    title: "하나씩 바꾼 반응",
    query: "",
    fields: ["tag", "parameter", "value", "h", "room"],
    notes: "value의 단위는 parameter 열의 값에 따릅니다.",
    count: 116,
    size: 39,
  },
  {
    key: "leads",
    link: "leads",
    title: "유한한 전선 두 가닥",
    query: "pitch=2.13 radius=0.05",
    fields: ["length", "low", "high", "trial", "long"],
    notes:
      "길이와 반경은 mm, low와 high는 하한과 상한, trial은 표면 전하를 균일하게 둔 값, long은 긴 전선 근사입니다. 모두 fF입니다.",
    count: 90,
    size: 7,
  },
  {
    key: "width",
    link: "meter",
    title: "판독기에서 가능한 전하",
    query: "q=40 gap=0.042 order=36",
    fields: ["sd", "ratio", "room", "g", "k400"],
    notes: "g는 pC/mm입니다. ratio가 0이면 벽에 전하를 두지 않았습니다.",
    count: 1086,
    size: 17,
  },
  {
    key: "map",
    link: "",
    title: "방울의 압력 지도",
    query: "",
    fields: ["key", "gap", "q", "room", "peak"],
    notes: "gap은 변형 전 mm, room은 변형 후 µm, peak는 Pa입니다.",
    count: 21,
    size: 28,
  },
  {
    key: "geometry",
    link: "",
    title: "모형의 실제 치수",
    query: "",
    fields: ["name", "gap", "space", "ul", "centreError"],
    notes: "길이는 mm, 부피 ul은 µL입니다. glass는 유리 부피(mm³)입니다.",
    count: 4,
    size: 12,
  },
  {
    key: "two",
    link: "transfer",
    title: "두 전극과 고정된 구",
    query: "t=0",
    fields: ["t", "mark", "sd", "g", "c"],
    notes: "t와 mark는 도, sd는 mm입니다.",
    count: 666,
    size: 26,
  },
  {
    key: "orders",
    link: "transfer",
    title: "고정된 구의 해상도",
    query: "",
    fields: ["n", "order", "az", "c", "g"],
    notes: "n은 격자 번호입니다. c는 pF입니다.",
    count: 15,
    size: 33,
  },
  {
    key: "clear",
    link: "transfer",
    title: "벽 두께와 처음 틈",
    query: "",
    fields: ["wall", "gap", "g", "c", "tip"],
    notes: "거리 wall과 gap은 mm입니다.",
    count: 28,
    size: 26,
  },
  {
    key: "space",
    link: "bound",
    title: "전극 배치의 수학적 상한",
    query: "",
    fields: ["sd", "sign", "n", "lower", "upper"],
    notes: "lower와 upper는 선택한 계산 공간에서 얻은 강성 경계입니다.",
    count: 96,
    size: 20,
  },
  {
    key: "surface",
    link: "bound",
    title: "최적 전하와 전압의 각도 분포",
    query: "i=0 angle>=0",
    fields: ["i", "angle", "short_charge", "short_voltage", "read_charge"],
    notes: "angle은 도입니다. 전하와 전압은 최적화에 사용한 분포입니다.",
    count: 4332,
    size: 6,
  },
  {
    key: "ideal",
    link: "bound",
    title: "안쪽 구와 전면 전극",
    query: "deg=0",
    fields: ["gap", "sign", "k", "q", "field"],
    notes: "deg는 각도, q는 pC입니다.",
    count: 366,
    size: 12,
  },
  {
    key: "cover",
    link: "bound",
    title: "유리 두께와 연속 도체",
    query: "",
    fields: ["wall", "gap", "sd", "q", "k"],
    notes: "wall과 gap은 mm입니다. cover는 덮개유리 판매 규격표와 별개입니다.",
    count: 84,
    size: 12,
  },
  {
    key: "fold",
    link: "pull",
    title: "방울이 늘어나는 경로",
    query: "",
    fields: ["h", "q", "e", "room", "peak"],
    notes: "h와 room은 µm, q는 pC, e는 복원력 비입니다.",
    count: 32,
    size: 29,
  },
  {
    key: "fold-check",
    link: "pull",
    title: "표면 해상도 재검산",
    query: "",
    fields: ["name", "h", "q", "minEig", "skew"],
    notes: "minEig는 가장 작은 고윳값입니다.",
    count: 56,
    size: 8,
  },
  {
    key: "axis",
    link: "pull",
    title: "회전 대칭 해와 비교",
    query: "",
    fields: ["h", "order", "degree", "q"],
    notes: "q는 pC입니다.",
    count: 24,
    size: 4,
  },
  {
    key: "candidates",
    link: "search",
    title: "초기 형상 768개",
    query: "ok=True room>=20 eta>=0.1",
    fields: ["t", "gap", "r", "d", "eta"],
    notes: "길이는 mm입니다. room은 µm, eta는 비입니다.",
    count: 768,
    size: 37,
  },
  {
    key: "full",
    link: "search",
    title: "같은 형상 768개 재계산",
    query: "ok=True room>=20 eta>=0.1",
    fields: ["i", "t", "r", "d", "eta"],
    notes: "i는 0부터 세는 번호입니다. 표면 복원력 조건은 별도로 확인합니다.",
    count: 768,
    size: 38,
  },
  {
    key: "retest",
    link: "search",
    title: "첫 통과 후보 세 해상도",
    query: "",
    fields: ["i", "order", "room", "e", "eta"],
    notes: "해상도 order와 방울의 복원력 e를 대조합니다.",
    count: 48,
    size: 38,
  },
  {
    key: "near",
    link: "search",
    title: "경계에 가까운 후보 72차",
    query: "",
    fields: ["i", "room", "e", "odd", "eta"],
    notes: "음수 번호는 별도로 둔 비교 형상입니다.",
    count: 37,
    size: 38,
  },
  {
    key: "retry",
    link: "search",
    title: "처음 실패한 조건의 연속 추적",
    query: "",
    fields: ["i", "sampled", "hMax", "qMax", "status"],
    notes: "qMax는 추적한 경로에서 관찰한 가장 큰 전하(pC)입니다.",
    count: 26,
    size: 5,
  },
  {
    key: "zoom",
    link: "search",
    title: "좁은 영역 재탐색",
    query: "",
    fields: ["r", "d", "room", "eta", "e"],
    notes: "r은 전극 반경, d는 간격입니다. 단위는 mm입니다.",
    count: 52,
    size: 37,
  },
  {
    key: "spring",
    link: "sign",
    title: "힘과 에너지의 검산",
    query: "name=sheet",
    fields: ["order", "shift", "kt", "ku", "ktE", "kuE"],
    notes: "kt와 ku는 연결·분리 강성(µN/m)입니다. E는 에너지 차분입니다.",
    count: 15,
    size: 24,
  },
  {
    key: "frequency",
    link: "hertz",
    title: "주파수에 따른 진동 응답",
    query: "name=sheet mu=1 hz>=114 hz<=116",
    fields: ["order", "hz", "g", "gi", "kr", "ki"],
    notes: "mu는 기준 점성 손실의 배수, kr과 ki는 강성의 실수부와 허수부(µN/m)입니다.",
    count: 1908,
    size: 16,
  },
  {
    key: "circuit",
    link: "hertz",
    title: "ngspice 검산",
    query: "name=sheet mu=1",
    fields: ["hz", "vr", "vi", "relV", "relF"],
    notes: "relV와 relF는 회로와 원래 계산의 상대 차이입니다.",
    count: 945,
    size: 11,
  },
  {
    key: "support",
    link: "support",
    title: "수직 받침과 전기적 변형",
    query: "name=sheet",
    fields: ["order", "down", "room", "e", "traction"],
    notes: "room은 µm, traction은 µN입니다.",
    count: 173,
    size: 13,
  },
  {
    key: "paths",
    link: "support",
    title: "곡선 궤적과 매달린 방울",
    query: "",
    fields: ["name", "length", "estimate", "direct", "error"],
    notes: "길이는 mm, 강성과 그 차이는 mN/m입니다.",
    count: 48,
    size: 11,
  },
  {
    key: "slit",
    link: "gap",
    title: "정면 틈의 밝기",
    query: "focus=0",
    fields: ["name", "stop", "focus", "window", "ratio"],
    notes: "window는 선택한 창에 들어온 빛의 등가 폭(µm)입니다.",
    count: 108,
    size: 9,
  },
  {
    key: "wave",
    link: "gap",
    title: "경계의 에너지 보존",
    query: "",
    fields: ["name", "micron", "polar", "inlet", "exit", "loss"],
    notes: "micron은 파장(µm)입니다. inlet에서 exit와 loss를 빼서 비교합니다.",
    count: 18,
    size: 9,
  },
  {
    key: "pupil",
    link: "gap",
    title: "광학 격자와 조건 변화",
    query: "",
    fields: ["tag", "window", "peak", "maxdiff", "rms"],
    notes: "window는 등가 폭(µm), rms는 기본 밝기 곡선과의 제곱평균제곱근 차이입니다.",
    count: 8,
    size: 12,
  },
  {
    key: "cuts",
    link: "gap",
    title: "가로 여섯 단면의 빛",
    query: "",
    fields: ["case", "x", "wave", "na", "window"],
    notes: "x는 가운데에서 떨어진 거리(µm)입니다.",
    count: 1620,
    size: 10,
  },
  {
    key: "round",
    link: "trace",
    title: "구의 위치와 배율을 바꾼 빛",
    query: "x=370 focus=0 stop=0.05",
    fields: ["h", "wave", "pol", "x", "window"],
    notes: "높이와 가로 위치는 µm입니다.",
    count: 14688,
    size: 9,
  },
  {
    key: "contrast",
    link: "trace",
    title: "구와 다른 정도",
    query: "mode=set stop=0.05 focus=0",
    fields: ["case", "gain", "black", "distance", "upper"],
    notes: "여섯 단면의 측정값에 선형계획법을 적용했습니다.",
    count: 810,
    size: 16,
  },
  {
    key: "holdout",
    link: "trace",
    title: "표 바깥의 구와 정밀 격자",
    query: "",
    fields: ["name", "h", "x", "wave", "window"],
    notes: "개별 광원의 window는 µm입니다.",
    count: 6804,
    size: 10,
  },
  {
    key: "blind",
    link: "trace",
    title: "표에 없는 조건으로 검산",
    query: "mode=set scale=1",
    fields: ["name", "h", "stop", "focus", "d"],
    notes: "d는 가장 가까운 구의 조합과의 차이(µm)입니다.",
    count: 567,
    size: 14,
  },
  {
    key: "channels",
    link: "trace",
    title: "파장과 편광을 따로 본 세 단면",
    query: "glass=1.497 cone=0.009 name=sheet100 stop=0.05 focus=0",
    fields: ["wave", "pol", "x", "window", "error"],
    notes: "x와 window는 µm, cone은 rad입니다.",
    count: 13608,
    size: 10,
  },
  {
    key: "three",
    link: "trace",
    title: "세 곳의 밝기와 기준 비율",
    query: "scale=1 offset=0 focus=0 stop=0.05 glass=1.497 cone=0.009",
    fields: ["name", "left", "mid", "right", "ratio"],
    notes: "세 곳의 읽기는 µm, ratio는 기준 차이로 나눈 값입니다.",
    count: 1944,
    size: 13,
  },
  {
    key: "angular",
    link: "trace",
    title: "빛의 방향을 늘린 재계산",
    query: "name=sheet60 focus=0 stop=0.05",
    fields: ["count", "wave", "pol", "x", "value"],
    notes: "count는 방향 수, value는 등가 폭(µm)입니다.",
    count: 2592,
    size: 10,
  },
  {
    key: "fan",
    link: "trace",
    title: "각도별 재계산의 밝기 비",
    query: "focus=0 stop=0.05",
    fields: ["name", "cone", "count", "ratio"],
    notes: "count는 방향 수, cone은 rad입니다.",
    count: 216,
    size: 11,
  },
  {
    key: "card",
    link: "card",
    title: "A4 인쇄 길이",
    query: "",
    fields: ["label", "name", "x", "height", "print_mm"],
    notes: "실물 비교 형상은 µm, print_mm은 종이에서 잰 mm입니다.",
    count: 30,
    size: 5,
  },
];
export const total = catalogue.reduce((n, t) => n + t.count, 0);
export type Entry = (typeof catalogue)[number];
export type Table = { columns: string[]; rows: string[][] };
export function readTable(item: Entry, text: string): Table {
  const clean = text.trimEnd().split(/\r?\n/);
  // This collection has a fixed, quote-free schema emitted by shell_files.py.
  if (clean.length !== item.count + 1 || text.includes('"'))
    throw Error("표의 행 수 또는 따옴표 형식이 다릅니다. 원본을 확인하세요.");
  const [columns, ...rows] = clean.map((r) => r.split(","));
  if (
    columns.length !== item.size ||
    rows.some((r) => r.length !== item.size) ||
    new Set(columns).size !== columns.length ||
    item.fields.some((k) => !columns.includes(k))
  )
    throw Error("열 이름과 개수를 확인하세요.");
  return { columns, rows };
}
export function filterTable(table: Table, query: string) {
  const matches = query.trim()
    ? query
        .trim()
        .split(/\s+/)
        .map((term) => {
          const m = /^([a-zA-Z0-9_]+)(<=|>=|=|<|>)([^=<>]+)$/.exec(term);
          if (!m) throw Error("조건은 q=90 또는 room>=20처럼 적고 공백으로 구분하세요.");
          const [, name, op, value] = m;
          const i = table.columns.indexOf(name);
          if (i < 0) throw Error("열 이름을 원래 대소문자대로 적으세요. 찾지 못한 열은 " + name + " 입니다.");
          const n = Number(value);
          if (!Number.isFinite(n)) {
            if (op !== "=") throw Error("크기 비교는 숫자 열에만 적용할 수 있습니다.");
            return (r: string[]) => r[i] === value;
          }
          return (r: string[]) => {
            const x = Number(r[i]);
            if (!r[i] || !Number.isFinite(x)) return false;
            return op === "="
              ? x === n
              : op === ">="
                ? x >= n
                : op === "<="
                  ? x <= n
                  : op === ">"
                    ? x > n
                    : x < n;
          };
        })
    : [];
  return table.rows.flatMap((r, i) => (matches.every((t) => t(r)) ? [i] : []));
}
export function take(table: Table, ids: number[]) {
  return [table.columns, ...ids.map((i) => table.rows[i])].map((r) => r.join(",") + "\n").join("");
}
