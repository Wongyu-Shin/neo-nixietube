import Link from "next/link";
import { Paper, Section, Download, archive, base, Icon } from "../lab/ui";
export const metadata = { title: "자료실" };
const toc = [
  ["files", "연구 파일"],
  ["makers", "제작자 사례"],
  ["references", "학술 문헌"],
  ["materials", "규격·안전·구매"],
  ["archive", "이전 프로젝트"],
];
const papers = [
  [
    "기체 방전과 재료",
    [
      [
        "https://mail.ipb.ac.rs/~sasha/papers/16-Petrovic_Dujko_09_jpd_Review.pdf#page=22",
        "Petrović 외 · 전자 수송과 이온화 계수 (2009)",
        "표 2의 기체별 계수와 유효 범위로 단위 전압당 증폭과 음극의 유효 방출량을 계산합니다.",
      ],
      [
        "https://www.tube-tester.com/sites/nixie/dat_arch/Z550M_2.pdf#page=6",
        "Philips · Z550M 보조 방전",
        "보조 방전이 주 방전 점화에 미친 영향을 보고합니다. S0와 S1은 겹친 숫자 전극에 적용하기 위해 만든 별도 설계입니다.",
      ],
      [
        "https://www.cambridge.org/core/journals/journal-of-plasma-physics/article/experimental-study-of-argon-gas-breakdown-with-symmetric-and-asymmetric-electrode-configurations/43A95C50BE589CB50E1D3657083FB1AF",
        "Hridya & Choudhary · J. Plasma Phys. (2026)",
        "아르곤에서 지름과 간격이 다른 전극을 비교했습니다. 형상이 달라지면 같은 p·d의 결과도 다릅니다.",
      ],
      [
        "https://arxiv.org/pdf/2511.23108v1#page=8",
        "같은 연구의 사전 공개본 · 그림 4",
        "8쪽의 두 실험 계열에서 8개 표식을 읽었습니다. 출판본과 독립된 연구로 중복하여 세지 않습니다.",
      ],
      [
        "https://journals.aps.org/pra/abstract/10.1103/PhysRevA.13.1219",
        "Physical Review A · Ne–Xe",
        "다른 원자가 들뜬 네온의 에너지를 받아 이온화하는 과정을 다룹니다. 밀봉 관의 최적 조성을 정하는 자료로는 부족합니다.",
      ],
      [
        "https://research.ibm.com/publications/influence-of-the-secondary-electron-emission-coefficient-of-argon-on-paschen-breakdown-curves-in-ac-plasma-panels-for-neon01percent-argon-mixture",
        "IBM Research · 네온과 아르곤 혼합 패널",
        "네온에 아르곤을 소량 섞어도 전극에서 2차 전자가 얼마나 잘 나오는지가 중요합니다. 교류 패널의 조건입니다.",
      ],
      [
        "https://www.tandfonline.com/doi/full/10.1088/1468-6996/12/3/034410",
        "STAM · C12A7 일렉트라이드 음극",
        "그림 10과 표 1의 전극 비교에서 유지 전압과 점화 전압의 개선 폭이 달랐습니다.",
      ],
    ],
  ],
  [
    "접촉 대전과 기계 발광",
    [
      [
        "https://www.nature.com/articles/34617",
        "Nature · 수은과 유리의 접촉선",
        "붙었다 떨어지는 경계와 짧은 전하 이동을 조사했습니다. 구리 구가 같은 현상을 낼지는 별도 문제입니다.",
      ],
      [
        "https://www.nature.com/articles/s41467-023-43721-1",
        "Nature Communications · 전하의 소실 (2023)",
        "접촉면이 분리되는 동안 가스 방전으로 전하가 줄 수 있습니다. 발전기 순전하를 실제로 읽어야 합니다.",
      ],
      [
        "https://doi.org/10.1007/s10035-021-01132-3",
        "Granular Matter · 입자 운동과 빛",
        "용기 주변의 발광 사례입니다. 셀 내부와 외부를 따로 관찰할 근거입니다.",
      ],
      [
        "https://doi.org/10.3847/PSJ/adc579",
        "Hock, Teiser & Wurm · PSJ (2025)",
        "유리 입자의 충돌과 기체 이온화를 조사한 행성과학 연구입니다. 조명에 필요한 광량은 따로 측정해야 합니다.",
      ],
      [
        "https://www.nature.com/articles/s41467-018-06198-x",
        "Nature Communications · 기계 구동 미세 플라스마",
        "기계적 움직임에서 전기를 얻어 기체 방전을 일으킨 사례입니다. 셀 크기와 부하가 다릅니다.",
      ],
      [
        "https://doi.org/10.1021/acsaelm.5c02701",
        "ACS Applied Electronic Materials · 마찰전기와 네온 (2026)",
        "복합재 발전기로 네온을 발광시킨 연구입니다. 기성 유리 셀의 양면을 통한 결합 효율은 알 수 없습니다.",
      ],
      [
        "https://www.mdpi.com/2673-706X/6/4/36",
        "마찰전기 발전기와 희가스 (2026)",
        "그림 6에서 여러 기체의 방전을 비교합니다. 실험 장치에 따라 발생 전압과 접촉 속도가 다릅니다.",
      ],
      [
        "https://www.nature.com/articles/s41378-026-01259-4",
        "Lee 외 · 탈진기와 마찰전기 발전 (2026)",
        "시간 간격을 조절하는 장치를 발전부에 적용했습니다. 보고된 지속 시간을 이 프로젝트의 발광 시간과 구분합니다.",
      ],
      [
        "https://www.nature.com/articles/s43246-026-01289-5",
        "Communications Materials · 정전기 펄스 (2026)",
        "짧은 방전 펄스가 생기는 조건을 다룹니다. 개방전압만으로는 기체에 전달된 에너지를 구할 수 없습니다.",
      ],
      [
        "https://www.nature.com/articles/s41467-025-56007-5",
        "Nature Communications · 기계발광 고분자 (2025)",
        "고체 재료 자체에서 빛을 내는 대안입니다. 유리 파손 위험을 피하면서 동작 감각을 비교할 수 있습니다.",
      ],
    ],
  ],
] as const;
const materials = [
  [
    "https://www.schott.com/en-us/products/borofloat/technical-details",
    "SCHOTT · BOROFLOAT 33",
    "파장별 굴절률 및 유전율의 참고 재료입니다. 실제 원통 유리의 성적서가 필요합니다.",
  ],
  [
    "https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable2.htm",
    "NIST · 네온의 강한 선",
    "스펙트럼 대조용입니다. 이 표는 저장소의 파셴 점화 전압 표와 별개입니다.",
  ],
  [
    "https://physics.nist.gov/PhysRefData/Handbook/Tables/kryptontable2.htm",
    "NIST · 크립톤의 강한 선",
    "다른 기체의 혼입 여부는 여러 선의 위치와 계측기 분해능을 함께 봅니다.",
  ],
  [
    "https://www.nist.gov/pml/sensor-science/optical-radiation/realization-candela",
    "NIST · 칸델라와 시감 효율",
    "사람 눈의 최대 시감 효율을 이용해 광속 상한을 구했습니다.",
  ],
  [
    "https://vcclite.com/_pdf/Neon%20Indicator%20Lamps_7_%26_8.pdf",
    "VCC · 네온 표시등 사양서",
    "A1A의 점화 사양을 비교했습니다. 성분 확인과 수은 불검출을 대신할 수 없습니다.",
  ],
  [
    "https://www.who.int/news-room/fact-sheets/detail/mercury-and-health",
    "WHO · 수은 노출과 건강",
    "수은 사용과 과거 수은을 넣었던 관의 재사용을 제외한 근거입니다.",
  ],
  [
    "https://ehs.princeton.edu/laboratory-research/laboratory-equipment-and-engineering/pressure-and-vacuum-systems",
    "Princeton EHS · 압력과 진공",
    "내파 위험, 진공에 적합한 기구, 차폐가 필요한 이유를 다룹니다.",
  ],
  [
    "https://microbit.org/get-started/user-guide/electrical-product-guidance/",
    "micro:bit · 전기 안전 안내",
    "보드 취급과 전원, 과열을 피하는 조건입니다.",
  ],
  [
    "https://microbit-micropython.readthedocs.io/en/v2-docs/accelerometer.html",
    "micro:bit · 가속도계 API",
    "기울기 센서의 축 방향과 중력 단위를 확인하는 문서입니다.",
  ],
  [
    "https://www.devicemart.co.kr/goods/view?no=14484310",
    "디바이스마트 · micro:bit V2",
    "보드만 27,500원 기준입니다. 부가세·판매 구성·재고를 결제 전에 다시 확인하세요.",
  ],
  [
    "https://www.devicemart.co.kr/goods/view?no=1061716",
    "디바이스마트 · Micro-B 케이블",
    "USB-A를 쓰는 PC 기준으로 2,750원을 적용했습니다.",
  ],
  [
    "https://ddm.startup-plus.kr/rental/equipment/18",
    "동대문구 창업지원센터 · 레이저 장비",
    "공공 장비의 교육 조건을 검토했습니다. 니켈 가공 승인 여부는 미확인입니다.",
  ],
  [
    "https://neonsign.kr/",
    "제일아트네온 · 유리 네온 제작",
    "제작 문의 후보입니다. 무수은 전용 설비와 소형 시험 셀 제작 능력, 견적은 확인되지 않았습니다.",
  ],
];
function Refs({ rows }: { rows: ReadonlyArray<readonly string[]> }) {
  return (
    <>
      {rows.map(([url, title, note]) => (
        <div key={url} className="ref">
          <a href={url}>{title} ↗</a>
          <span>{note}</span>
        </div>
      ))}
    </>
  );
}
export default function Library() {
  return (
    <Paper
      index="05  /  LIBRARY"
      title="자료실"
      summary="도면과 계산 파일을 내려받고, 각 판단을 뒷받침하는 논문·제작 기록·사양서를 확인하세요. 문헌과 판매 정보는 2026년 12월 20~24일에 검토했습니다."
      sections={toc}
    >
      <Section id="files" n="01 / 05" title="다시 계산할 수 있는 파일">
        <p>집에서는 숫자와 흐름의 인쇄물, 두 관 위의 물 시험지를 사용합니다. 금속·광학 시험용 STEP은 전문 기관과 치수를 검토하는 용도입니다. 감압 용기나 밀봉 제작 사양으로 사용할 수 없습니다.</p>
        {[
         ["/planar","평면 숫자 P10",["p10-print.svg","p10.step","p10-carrier.step","p10-cut.dxf","p10-request.txt"]],
         ["/prism/bubble","은빛 흐름 P0 · P1 · P2",["prism-bubble.svg","prism-print.svg","flow-print.svg","prism.step","prism-check.csv","prism-bubble.csv"]],
         ["/gallium","합금과 유리",["metal-protocol.txt","metal-cell.step","metal-fusion.csv","metal-loft.csv","metal-tracks.csv"]],
         ["/gallium/shell/audit#data","갈륨 합금과 유리 · 44개 원자료 표 검색",["guard.csv","fraction.csv","fan.csv","leads.csv"].map(k=>"metal-shell-"+k)],
         ["/gallium/shell","방울의 압력 지도와 유리 4종",["point.step","wide.step","early.step","sheet.step","geometry.csv","map.csv"].map(k=>"metal-shell-"+k)],
         ["/gallium/shell/card","가로 여섯 곳의 틈을 재는 A4 비교판",["card.pdf","card.csv"].map(k=>"metal-shell-"+k)],
         ["/gallium/shell/hertz","방울 표면과 누설을 연결한 등가회로",["sheet.cir","point.cir","wide.cir","circuit.csv"].map(k=>"metal-shell-"+k)],
         ["/gallium/bowl","회전식 거울과 곡면 시편",["view.step","parts.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/bench","실물 크기로 놓는 거울과 표적",["cradle.pdf","card.pdf","cross.pdf","shutter.pdf"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/optics","거울 배치와 상의 겹침",["approach.csv","contacts.csv","visibility.csv","ghost.csv","hysteresis.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/gloss","유광판과 편광",["aim.csv","corners.csv","reflect.csv","warp.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/proof","교점과 시야의 오차",["anchor.csv","centres.csv","clear.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/motion","방울의 고속 촬영 분석",["controls.csv","roll.csv","variants.csv","flight.csv","strike.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/turn","아래 방향과 숨은 두께",["descent.csv","direction.csv","turn.csv","envelopes.csv","uncertainty.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/force","접촉 마찰과 회전 운동",["laws.csv","forecast.csv","transfer.csv","dahl.csv","drive.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/spots","색점 설계와 위치 오차",["ink.csv","margin.csv","stress.csv","paired.csv","double.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/switch","전기 연결과 에너지",["twin.cir","switch.csv","split.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/bowl/reader","시각 오차와 두 궤적 읽기",["camera.csv","noise.csv","pair-24.csv","pair-36.csv","pair-40.csv"].map(k=>"metal-bowl-"+k)],
         ["/gallium/cups","왕복하는 시편과 두 감지관",["cell.step","parts.csv","weights.csv","mesh.csv","proof.csv","limit.csv","cycle.csv","map.bin"].map(k=>"metal-cups-"+k)],
         ["/gallium/cups/return","왕복 전압 기록과 신호 대조",["in","out","inSlow","outFast","blank","moving","seam","bare","stained","loss","reverse","one","small","none"].map(k=>"metal-cups-leg-"+k+".csv")],
         ["/gallium/cups/limits","전하의 오차와 숨은 전하 반례",["glass.bin","metal.bin","hidden.csv","intervals.csv","linear.csv","filter.csv"].map(k=>"metal-cups-"+k)],
         ["/gallium/cups/circuit","전하 증폭과 교류 제거",["reference.cir","analog.csv","stops.csv","noise.csv","stress.csv","clock.csv","codes.csv"].map(k=>"metal-cups-"+k)],
         ["/gallium/peel","유리와 갈륨 합금 · 방울 윤곽",["side","radius","bright","sensitivity","depth"].map(k=>"metal-peel-"+k+".csv")],
         ["/gallium/peel/edge","표식과 경계 추적 · 필름 전사",["edge-frames","edge-tracks","edge-tests","belt","belt-tests"].map(k=>"metal-peel-"+k+".csv")],
         ["/gallium/peel/mechanics","산화막 굽힘과 방울의 힘",["balance","bending"].map(k=>"metal-peel-"+k+".csv")],
         ["/gallium/peel/panel","전극 배열 · 정지와 판독 조건",["patterns","stops","joint","stress","3d","weights","timing","zones"].map(k=>"metal-peel-"+k+".csv")],
         ["/gallium/peel/read","세 전극의 모의 신호와 소실 시간",["example","moving","split","compact","thick-clean","offset","opposite","slide","void","continuous","pieces"].map(k=>"metal-peel-"+k+".csv")],
         ["/gallium/peel/test","느린 분리와 적분 증폭기",["check.cir","source.csv","amplifier.csv","spice.csv"].map(k=>"metal-peel-"+k)],
         ["/gallium/stagger","두 관의 엇갈린 감지선",["cell.step","parts.csv","movement.csv","kernels.csv"].map(k=>"metal-stagger-"+k)],
         ["/gallium/stagger/design","117개 배치와 480개 계산",["selection","audit"].map(k=>"metal-stagger-"+k+".csv")],
         ["/gallium/stagger/calibrate","금속 교정 모형과 직접 검산",["collar","direct","blind"].map(k=>"metal-stagger-"+k+".csv")],
         ["/gallium/stagger/decode","두 채널의 모의 전압",["soda","af"].flatMap(a=>["pair","rails","flat","miss"].map(b=>"metal-stagger-"+a+"-"+b+".csv"))],
         ["/gallium/stagger/decode","시간차와 회로 대조",["phases.csv","response.csv","pair.cir","miss.cir","spice.csv"].map(k=>"metal-stagger-"+k)],
         ["/gallium/core","유리관 속 전극과 조립도",["metal-core-cell.step","metal-core-parts.csv"]],
         ["/gallium/core/window","속 전극의 길이와 간섭",["widths","bounds","poses"].map(k=>"metal-core-"+k+".csv")],
         ["/gallium/core/polarity","양·음 자국과 전위 단면",["limits","examples","sections","bands","grids"].map(k=>"metal-core-"+k+".csv")],
         ["/gallium/core/work","중력이 공급하는 일과 검산 자료",["metal-core-intervals.csv","metal-core-witness.json.gz"]],
         ["/gallium/core/meter","모의 계기의 원시 전압",["raw-pair","raw-uniform","response"].map(k=>"metal-core-"+k+".csv")],
         ["/gallium/core/circuit","용량 행렬, 회로와 판독 오차",["coupling.csv","amplifier.csv","stability.csv","pair.cir","uniform.cir","spice.csv"].map(k=>"metal-core-"+k)],
         ["/gallium/rail","두 지지선과 밀폐 셀",["metal-rail-cell.step","metal-rail-parts.csv"]],
         ["/gallium/rail/shape","방울의 모양과 접촉 폭",["level","flat","shell"].map(k=>"metal-rail-"+k+".csv")],
         ["/gallium/rail/load","간격과 무게중심별 지지력",["height","peak","modes"].map(k=>"metal-rail-"+k+".csv")],
         ["/gallium/rail/slide","각도 분포와 접촉선의 힘",["stroke","line"].map(k=>"metal-rail-"+k+".csv")],
         ["/gallium/rail/color","칸막이와 반사색",["optics","positions","rays","spectrum","frame","frame-check"].map(k=>"metal-rail-"+k+".csv")],
         ["/gallium/rail/shade","차광판과 밝기 검산",["baffles","aim","mesh","tolerance","probe","scan","mask-choices","mask"].map(k=>"metal-rail-"+k+".csv")],
         ["/gallium/rail/water","두 관 위의 물과 사진 판독",["water.pdf","water.csv","photo.csv","interpolate.csv"].map(k=>"metal-rail-"+k)],
         ["/gallium/force","유리 표면과 힘의 지도",["metal-force-maps.csv","metal-force-ring.csv","metal-force-check.csv"]],
         ["/gallium/tilt/field","전하와 액정, 이온 이동",["runs","pairs","depth","state","transfer","start"].map(k=>"metal-tilt-"+k+".csv")],
         ["/gallium/tilt/reflection","전반사와 파동 검산",["strips","reflection","wave","wave-read","wave-test"].map(k=>"metal-tilt-"+k+".csv")],
         ["/gallium/tilt/read","밝기에서 전하 복원",["blind","decode","noise"].map(k=>"metal-tilt-"+k+".csv")],
         ["/gallium/tilt/skin","투명 잔막에 의한 오차",["film","basis","profiles","row-noise"].map(k=>"metal-tilt-"+k+".csv")],
         ["/gallium/tilt/calibration","교정판 전압과 촬영 횟수",["drive","upper","substitute","standard","modes","dose","ensemble"].map(k=>"metal-tilt-"+k+".csv")],
         ["/gallium/tilt/bench","전반사 측정대와 초점",["parts.csv","focus.csv","bench.step","guide.svg"].map(k=>"metal-tilt-"+k)],
         ["/gallium/force/head","유리 밖 검출기와 교정판",["cell.step","cell-air.step","reference.step","reference-air.step","parts.csv","shape.csv","mesh.csv","plate.csv"].map(t=>"metal-force-head-"+t)],
         ["/gallium/force/travel","막의 이동과 배기구",["schedule","travel","grid","modes","corners","ports","breath","refine","ranges","lifetime"].map(t=>"metal-force-head-"+t+".csv")],
         ["/gallium/force/window","유리와 지지벽, 압력 보상",["cell","clamp","thermal","limits","rear","wall","edge","alignment","disk","proof"].map(t=>"metal-force-head-"+t+".csv")],
         ["/gallium/force/gauge","정전용량의 판독과 교정",["metal-force-head-read.csv"]],
         ["/gallium/force/proof","한 부호의 한계 검산",["metal-force-coeff.csv","metal-force-pairs.csv","metal-force-vertical.csv"]],
         ["/gallium/bridge","두 유리 사이의 금속 방울",["metal-bridge.step","metal-bridge-free.step","metal-bridge.csv","metal-bridge-fit.csv","metal-bridge-parts.csv","metal-bridge-free-fit.csv","metal-bridge-free-parts.csv","metal-bridge.svg"]],
         ["/gallium/facing","위아래 전하의 부호",["metal-facing.csv"]],
         ["/gallium/liner","얇은 안판과 칸막이",["metal-liner.csv","metal-rear-gap.csv","metal-dividers.csv","metal-dividers-rear.csv"]],
         ["/gallium/flex","안판의 휨",["metal-liner-plate.csv","metal-liner-flex.csv","metal-liner-convergence.csv","metal-liner-contact.csv"]],
         ["/gallium/streak","남은 금속막의 전기적 연결",["metal-streak.csv"]],
         ["/gallium/pulse","한 면의 섬광",["metal-pulse-ledger.csv","metal-pulse-clock.csv","metal-pulse-seeds.csv","metal-pulse-arrivals.csv","metal-pulse-mobility.csv"]],
         ["/gallium/relay","양면의 섬광",["metal-relay-ledger.csv","metal-relay-seeds.csv","metal-relay-clock.csv","metal-relay-frames.csv","metal-screen-check.csv"]],
         ["/gallium/induction","밖에서 읽는 전하와 섬광",["metal-induction.csv","metal-induction-cases.csv"]],
         ["/gallium/flash","눈에 도착하는 광자",["metal-flash.csv","metal-flash-spot.csv","metal-flash-light.csv","metal-flash-lines.csv","metal-flash-control.csv"]],
         ["/gallium/uv","진공 자외선과 형광",["metal-uv.csv","metal-uv-delay.csv","metal-uv-peaks.csv","metal-uv-cylinder.csv"]],
         ["/gallium/guide","집광판과 통로",["metal-guide.csv","metal-guide-route.csv","metal-guide-bridge.csv","metal-guide-window.csv","metal-guide-repeat.csv"]],
         ["/gallium/loupe","확대경 설계와 윤곽 대조",["box","derivatives","field","mask","pupils","raised","sight","stops","target"].map(k=>"metal-loupe-"+k+".csv")],
         ["/gallium/loupe/desk","종이 관찰대와 편광",["metal-loupe-bench.pdf","metal-loupe-cards.pdf",...["polar","seat","substrate"].map(k=>"metal-loupe-"+k+".csv")]],
         ["/gallium/loupe/seal","팽창 보상 막과 통로",["film","stress","bottle","coils","mix","limits","routes","route-mesh","packing"].map(k=>"metal-loupe-"+k+".csv")],
         ["/gallium/loupe/seal#part","밀봉부 조립과 빈 공간",["steel","loop","extra"].flatMap(k=>["metal-loupe-"+k+".step","metal-loupe-"+k+"-void.step"])],
         ["/gallium/transit","위 유리에서 바닥까지의 흐름",["cases","path","fit","oil","flux","rays","shell"].map(k=>"metal-transit-"+k+".csv")],
         ["/gallium/transit/measure","세 눈금과 윤곽 점검",["held","free"].flatMap(k=>["metal-transit-"+k+".pdf","metal-transit-pixels-"+k+".csv",...["600","900"].map(r=>"metal-transit-paper-"+k+"-"+r+".csv")])],
         ["/gallium/measure","유도 센서와 전하 복원",["metal-window.csv","metal-ambiguity.csv","metal-design.csv"]],
         ["/gallium/pressure","막과 유리의 접촉",["metal-dry.step","metal-pin.step","metal-pore.step","metal-vents.csv","metal-squeeze.csv","metal-pressure-designs.csv","metal-pressure-post.csv","metal-pressure-ranges.csv","metal-pressure-finite.csv","metal-pressure-holdout.csv","metal-pressure-charge.csv","metal-pressure-mesh.csv"]],
         ["/gallium/timing","첫 측정과 역산 검증",["metal-timing.csv"]],
         ["/gallium/sign","전하 부호와 양면 판독",["metal-mirror.step","metal-mirror-fit.csv","metal-mirror.csv","metal-mirror-check.csv","metal-mirror-3d.csv"]],
         ["/gallium/optics","광학 접촉 측정",["metal-porro.step","metal-polar-bounds.csv","metal-porro-search.csv"]],
         ["/gallium/slide","이동 중의 전하",["metal-retention.csv","metal-slide.csv","metal-bands.csv"]],
         ["/gallium/layer","형광층과 가려진 전기장",["metal-modes.csv","metal-grains.csv","metal-layer-check.csv"]],
         ["/gallium/avalanche","양이온 귀환과 부호",["metal-feedback.csv","metal-polarity.csv","metal-partitions.csv"]],
         ["/gallium/reader","세 판의 신호로 대전 밀도 읽기",["metal-reader.step","metal-reader-parts.csv","metal-reader-fit.csv","metal-reader.csv","metal-reader-check.csv","metal-reader-distance.csv","metal-reader-audit.csv",...["medium","near","thin"].flatMap(k=>[".step","-parts.csv","-fit.csv"].map(z=>"metal-reader-"+k+z))]],
         ["/gallium/patch","전하 자국과 방울 사이의 거리",["metal-patch-work.csv","metal-patch-moving.csv","metal-patch-speed.csv","metal-patch-gas.csv"]],
         ["/gallium/back","유리 아래 간격",["metal-back-near.step","metal-back-far.step","metal-backing.csv","metal-cycle.csv"]],
         ["/planar/fixture","무전원 고정구",["p10-jig.step","p10-fit.step","p10-witness.dxf","p10-stiffness.csv"]],
         ["/planar/comb","두 행 표시판",["p10-comb-cases.csv","p10-comb-cases-verify.csv","p10-comb-history.csv","p10-comb-angles.csv"]],
         ["/planar/comb/field","공간전하와 열선 쌍",["p10-comb-cases-balance.csv","p10-comb-cases-stress.csv","p10-comb-screen.csv","p10-comb-masks.csv"]],
         ["/planar/comb/clock","가열과 표시",["p10-comb-wave.csv","p10-comb-switch.csv","p10-comb-clock.csv","p10-comb-repeat.csv"]],
         ["/planar/comb/optics","반사와 발광",["p10-comb-filter.csv","p10-comb-lines.csv","p10-comb-hood.csv"]],
         ["/planar/electrons","평면판과 네온",["p10-gain.csv","p10-events.csv","p10-lines.csv","p10-capacitance.csv"]]
        ].map(([url,name,items])=><div key={String(url)}><h3><Link href={String(url)}>{name} ↗</Link></h3><div className="actions">{(items as string[]).map(v=><Download key={v} file={v}>{v}</Download>)}</div></div>)}
        <p><Link href="/prism/lens">물방울용 프리즘 한 개</Link>와 <Link href="/prism">흐름 관찰용 두 개</Link>의 광학 조건과 도면은 서로 다릅니다. 기록의 열 이름과 단위, 해석 범위는 각 문서의 계산 설명을 보세요.</p>
        <h3>이전 적층형과 보조 방전 대조</h3>
        <p>
          STEP은 설계용 입체 형상, STL은 표면을 삼각형으로 나눈 파일, CSV는 R 계열에서 전극별 핀과 리드선 양
          끝의 좌표를, S 계열에서 네 전극 사이의 여섯 거리를 기록합니다. 치수는 mm입니다. 도면에는 전극만 들어
          있으며 지지대, 관통부, 차폐와 외함 설계는 추가로 필요합니다.
        </p>
        {[
          ["r1", "전면 양극 기준 전극"],
          ["r2", "분할 양극 시험 전극"],
          ["r4", "숫자 재배치와 내벽 간격을 반영한 전극"],
          ["r4c", "가로살을 줄인 실험용 망"],
          ["s0", "시동 빗살 · 같은 높이의 두 탭"],
          ["s1", "시동 빗살 · 두 탭의 높이를 엇갈린 시편"],
        ].map(([rev, label]) => (
          <div key={rev}>
            <h3>
              {rev.toUpperCase()}　{label}
            </h3>
            <div className="actions">
              {["step", "stl", "csv"].map((ext) => (
                <Download key={ext} file={"electrodes-" + rev + "." + ext}>
                  {rev.toUpperCase()} {ext.toUpperCase()}
                </Download>
              ))}
            </div>
          </div>
        ))}
        <h3>3차원 광학 모형</h3>
        <p>
          <Link href="/viewer">3D 관찰실</Link>과 같은 입체 형상을 담은 GLB입니다. 길이 단위는 m입니다. 재질과
          부품 형상을 담습니다. 웹에서 추가한 발광 분포는 GLB와 분리해 불러옵니다. 발광 계산은 연구 코드 묶음의 셰이더에서 확인할 수 있습니다.
        </p>
        <div className="actions">
          {Object.entries({gallium:"갈륨",bridge:"두 유리 사이 방울",pulse:"한 번의 섬광",bench:"편광 시험대",reader:"세 판 판독기",patch:"방울과 자국",mirror:"양면 판독",pressure:"막과 방울",flare:"유리 받침",p10:"평면 숫자",fixture:"고정구",emitter:"24 V 주입",bubble:"기포",single:"물방울",prism:"프리즘",nixie:"적층형",baro:"구리"}).map(([key, label]) => (
            <a key={key} className="btn" href={base + "/optics/" + key + ".glb"} download>
              <Icon name="download" />
              {label} GLB
            </a>
          ))}
        </div>
        <p><Link href="/gallium/rail">두 줄 위의 방울</Link>에서 금속과 접촉한 두 면을 회전해 봅니다. <Link href="/gallium/rail/water#read">사진으로 물방울을 재는 도구</Link>에서는 관의 지름으로 실제 길이를 구합니다.</p>
        <div className="actions"><a className="btn" href={base+"/optics/rail-cell.glb"} download>두 관과 방울 GLB</a><a className="btn" href={base+"/optics/rail-flow.mp4"} download>관 위의 색 이동 MP4</a></div>
        <p><Link href="/gallium/tilt/bench">두 반사광으로 유리를 읽는 교정대</Link>는 광원, 카메라, 액정과 전극을 190개 부품으로 나눴습니다.</p>
        <div className="actions"><a className="btn" href={base+"/optics/tilt-bench.glb"} download>교정용 측정대 GLB</a></div>
        <p><Link href="/gallium/force/head#parts">유리 밖 검출기</Link>는 부품별 조립·공기 영역과 실제 절단면을 별도 파일로 제공합니다.</p>
        <div className="actions">
          <a className="btn" href={base+"/optics/bowl-view.glb"} download>거울과 회전식 홈 GLB</a>
          <a className="btn" href={base+"/optics/bowl-roll.mp4"} download>방울의 흔들림 MP4</a>
          <a className="btn" href={base+"/optics/bowl-drive.mp4"} download>두 접촉 모형 MP4</a>
          {Object.entries({"head-cell":"유리형","head-cell-cut":"유리형 단면","head-reference":"교정판","head-reference-cut":"교정판 단면"}).map(([key,label])=><a key={key} className="btn" href={base+"/optics/"+key+".glb"} download>{label} GLB</a>)}
        </div>
        <h3>시편과 계산 환경</h3>
        <div className="actions">
          <Download file="r3.svg">R3 인쇄 도안</Download>
          <Download file="r4-ab.svg">망 A·B 비교 도안</Download>
          <Download file="r4-ac.svg">망 A·C 비교 도안</Download>
          <Download file="bench.svg">종이 거치대</Download>
          <Download file="afterglow.py">보드 코드</Download>
          <Download file="request.txt">시험 문의서</Download>
          <Download file="research.zip">연구 소스 ZIP</Download>
        </div>
        <p>
          ZIP에는 수치 생성 코드, 파셴 표와 외부 대조점, 광선 추적 장면, CAD 작성 코드와 재실행 순서가 들어
          있습니다. 압축을 풀고 REPRODUCE.md의 실행 환경부터 확인하세요. 단계별 명령을 보여 주는 scripts/rebuild.py와
          장면별 카메라 선택·샘플 수가 기록된 optics/views.txt도 포함합니다. 생성된 대용량 도면은 위에서 따로 받을 수 있습니다. 사용한 글꼴과 광학 재료에 따라 다시
          만든 결과는 조금 달라질 수 있습니다.
        </p>
      </Section>
      <Section id="makers" n="02 / 05" title="제작자가 실제로 확인한 범위">
        <h3>
          <a href="https://youtu.be/3xf3A6VSyqA?si=Pxnv2SBkQVKrY0BS">
            Will Reil · How I Run a Tiny Electronics Factory From Home ↗
          </a>
        </h3>
        <p>
          ESP32 기판 15개씩 6장으로 90개를 조립하는 흐름입니다.{" "}
          <a href="https://www.youtube.com/watch?v=3xf3A6VSyqA&t=199s">3분 19초</a>의 스텐실 지지와 위치 맞춤,
          9~11분의 방향 오류가 중요했습니다. 조립 뒤에는 분리와 검사가 남아 있습니다. 생산 수량과 양품 수량을
          구분하고 첫 장의 방향을 확인한 뒤 나머지를 조립합니다. R3의 십자선과 기준선에도 이 원칙을 썼습니다.
        </p>
        <h3>
          <a href="https://youtu.be/v1iEvRrmtfM?si=DD2w5VzxPULH7JWO">
            polymatt · Making a Nixie Tube from Scratch ↗
          </a>
        </h3>
        <p>
          0.2 mm 니켈과 60 W MOPA 레이저를 사용하는 사례입니다.{" "}
          <a href="https://www.youtube.com/watch?v=v1iEvRrmtfM&t=1403s">23분 23초 이후</a>에 두 음극과 양극을
          넣은 아르곤 시험을 설명합니다. 뒤이어 펌프가 작동해도 누설이 남고 빛이 나지 않았다고 보고합니다.
          전극 가공, 밀봉, 점화를 독립된 시험으로 나눈 근거입니다.
        </p>
        <h3>
          <a href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1612s">
            styropyro 2 · 1675년의 기계식 전구 ↗
          </a>
        </h3>
        <p>
          26분 52초 부근에서는 외부 코일과 수은·크립톤 셀이 함께 등장합니다. 28분대의{" "}
          <Link href="/barometric#effect">무수은 후보 비교</Link>를 따로 검토했습니다. 가장 나았던 구리도
          수은보다 약했다고 보고합니다. 구리가 더 안전한 완성 조명을 보장한다는 의미는 없습니다.
        </p>
        <p className="hint">
          세 동영상은 공개 설명과 영어 자동 자막의 시각별 발언을 검토했습니다. 원본 영상 프레임을 직접
          측광하거나 장비 설정을 독립 검증하지 않았습니다. 수치가 설계를 결정할 때는 도면, 사양서와 실측을
          우선합니다.
        </p>
        <Refs
          rows={[
            [
              "https://hackaday.io/project/205138-different-vacuum-tubes/log/246432-simple-nixie-tube",
              "Quasi Scientist · Simple Nixie Tube (2026)",
              "접착제를 활용해도 배기 과정을 거친 사례입니다. 발광 기록에서 장기간의 기밀과 수명까지 알 수는 없습니다.",
            ],
            [
              "https://www.daliborfarny.com/story/",
              "Dalibor Farný · 제작과 초기 고장",
              "장인 제작의 양산 전환 과정과 초기 관의 현장 고장을 기록합니다. 첫 점등을 넘어 회차와 수명을 추적할 근거입니다.",
            ],
            [
              "https://raft.net/wp-content/uploads/2019/03/241-Neon-bulb-Make-it-Glow.pdf",
              "RAFT · 네온 표시등과 정전기",
              "밀봉 표시등이 정전기 검출에 쓰인 교육 사례입니다. 무수은 소재 인증은 별도입니다.",
            ],
            [
              "https://en.wikipedia.org/wiki/Barometric_light",
              "기압계 발광의 역사",
              "용어와 역사적 배경을 확인하는 출발점입니다. 장치 성능이나 제작 안전성의 근거로 쓰지 않았습니다.",
            ],
          ]}
        />
      </Section>
      <Section id="references" n="03 / 05" title="어떤 연구가 설계를 바꿨나">
        <p><Link href="/gallium/oxide">산화막과 자국</Link>은 사진에서 달라진 면적을 측정합니다. <Link href="/gallium/induction">전하 변화를 읽은 시각</Link>과 <Link href="/gallium/flash">광량을 센 방향</Link>을 함께 남겨야 빛이 보이지 않은 원인을 판단할 수 있습니다.</p>
        <p>핵심 실험은 <Link href="/gallium#evidence">갈륨과 유리의 대전 근거표</Link>에서 재료, 기하와 측정값을 나란히 읽을 수 있습니다. <Link href="/gallium/avalanche">전자·이온 귀환</Link>과 <Link href="/planar/electrons#collisions">네온 충돌 자료</Link>는 각각 계산에 쓴 논문과 표를 해당 위치에 연결했습니다.</p>
        {papers.map(([title, rows]) => (
          <div key={title}>
            <h3>{title}</h3>
            <Refs rows={rows} />
          </div>
        ))}
        <p className="hint">
          공개 원문, 그림, 초록으로 조건을 확인할 수 있는 범위에서 비교했습니다. 다른 압력·전극·광원에서 얻은
          수치를 이 프로젝트의 성능으로 옮기지 않습니다. 특허 신규성 조사는 포함하지 않았습니다.
        </p>
      </Section>
      <Section id="materials" n="04 / 05" title="규격과 국내 구매 조건">
        <Refs rows={materials} />
      </Section>
      <Section id="archive" n="05 / 05" title="2026년 4월 보관 문서">
        <p>
          당시의 판단과 자동화 설계를 확인하는 자료입니다. 압력, 밝기, 제작비와 가정 내 작업에 대한 종전
          결론은 <Link href="/review">12월 재검토</Link>에서 수정했습니다. 과거 공정을 가정에서 따라 하지
          마세요.
        </p>
        <div className="archiveLinks">
          {archive.map(([url, title]) => (
            <Link key={url} href={url}>
              {title} ↗
            </Link>
          ))}
        </div>
      </Section>
    </Paper>
  );
}
