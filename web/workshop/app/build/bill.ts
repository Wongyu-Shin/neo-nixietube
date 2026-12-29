import { cups, bottle, closure, tallBottle, fiberRod } from "../fountain/bottle/catalog"

export type Item = {
  key: string
  label: string
  desc: string
  unit: number | null
  ship: number | null
  href?: string
  quantity?: number
  group?: string
  free?: number
}
export type Input = { qty: number | string; price: number | string; fee: number | string; own: boolean }
export type Ledger = Record<string, Input>
function localPart(
  key: string,
  label: string,
  desc: string,
  goods: number,
  unit: number,
  quantity = 1,
): Item {
  return {
    key,
    label,
    desc,
    unit,
    quantity,
    ship: 2700,
    free: 66000,
    group: "device",
    href: "https://www.devicemart.co.kr/goods/view?no=" + goods,
  }
}
export const parts: Item[] = [
  localPart(
    "signalCap",
    "교정·읽기용 축전기",
    "FA18C0G2A102JNU06 · 1 nF C0G ±5%. 한 채널에 두 개, 교정용은 실측",
    16126119,
    682,
    4,
  ),
  localPart("pailAmp", "듀얼 증폭기", "MCP6002-I/P · PDIP 8핀", 6738384, 748),
  localPart("pailSupply", "전원 220 Ω", "R0 · 1% 저항 열 개 묶음, 한 개 사용", 2001, 330),
  localPart("pailDivider", "기준점 10 kΩ", "R1 · R2 · 1% 저항 열 개 묶음, 두 개 사용", 2034, 440),
  localPart("pailGuard", "차폐·교정 1 kΩ", "R3 · R5 · 1% 저항 열 개 묶음, 두 개 사용", 2014, 440),
  localPart("pailInput", "입력 1 MΩ", "R4 · 1% 저항 열 개 묶음, 한 개 사용", 2074, 330),
  localPart("pailCal", "교정 22 kΩ", "R6 · 1% 저항 열 개 묶음, 한 개 사용", 2040, 330),
  localPart("pailBypass", "전원용 100 nF", "K104K10X7RF5UH5 · 전원 핀에 가깝게", 7089039, 495),
  localPart("pailHolder", "AA 세 칸 홀더", "T-BHAA3 · 전지 별도", 15520913, 550),
  localPart("pailBoard", "시험용 보드", "400핀 · 누설이 크면 입력 주변을 별도로 절연", 1328148, 935),
  {
    key: "pailBox",
    label: "금속박과 받침",
    desc: "도통되는 박 두 장과 이음재, 절연 지지대, 두꺼운 종이와 고정재",
    unit: null,
    ship: null,
  },
  {
    key: "pailPower",
    label: "건전지와 배선",
    desc: "AA 알카라인 세 개, 절연선, 영점용 접점과 전환선",
    unit: null,
    ship: null,
  },
  {
    key: "pailMeter",
    label: "멀티미터와 교정",
    desc: "독립 전지식 직류 전압계와 기준 축전기의 용량 확인 비용",
    unit: null,
    ship: null,
  },
  {
    key: "signalGear",
    label: "두 채널 전압 기록 장비",
    desc: "DC 결합, 프로브 두 개와 입력 저항 확인. 전압 한계와 한 눈금도 기록",
    unit: null,
    ship: null,
  },
  {
    key: "signalRef",
    label: "저전압 교정 신호와 배선",
    desc: "절연된 신호원과 축전기 실측, 차폐·고정 배선 포함",
    unit: null,
    ship: null,
  },
  {
    key: "sodaSlide",
    label: "소다석회 유리 슬라이드",
    desc: "Marienfeld 1000412 · 76 × 26 × 1 mm 연마형 50장. 판매처 견적 재확인",
    unit: 8800,
    ship: 4400,
    free: 100000,
    href: "https://4science.net/shop/goods/1588",
  },
  {
    key: "egain",
    label: "시험실용 갈륨·인듐",
    desc: "Aldrich 495425-5G · EGaIn 5 g 판매 단위, 부가세 포함. 기관 보유분과 공급 조건부터 확인",
    unit: 224974,
    ship: null,
    href: "https://www.kolabshop.com/shop/item.php?it_id=495425",
  },
  {
    key: "recovery",
    label: "시료대와 회수",
    desc: "시료 고정구, 접촉면 영상, 이중 회수 용기와 폐기물 처리",
    unit: null,
    ship: null,
  },
  {
    key: "signalGlass",
    label: "무코팅 붕규산 유리",
    desc: "Ø25 × 3.3 mm 두 장이 한 쌍 · 세금 별도. 독립 시료 수와 단가 구간을 다시 확인",
    unit: 40600,
    quantity: 2,
    ship: null,
    href: "https://www.edmundoptics.co.kr/p/25mm-diameter-x-33mm-thickness-uncoated-borofloatreg-window/5376/",
  },
  {
    key: "signalAlloy",
    label: "갈륨·인듐·주석과 회수",
    desc: "원판 모형은 GaInSn 1 g 기준. 조성과 산화 이력, 시험실 제공분과 구매 단위를 확인",
    unit: null,
    ship: null,
  },
  {
    key: "signalStage",
    label: "시료대와 관찰 장비",
    desc: "바깥 구리박 두 장, 고정구, 변위·영상·힘 측정과 이중 회수 용기",
    unit: null,
    ship: null,
  },
  {
    key: "wire",
    label: "연질 스테인리스선",
    desc: "0.4 mm × 20 m · STS304 W1",
    unit: 1500,
    ship: 3000,
    href: "https://item.gmarket.co.kr/Item?goodscode=2281576757",
  },
  {
    key: "pin",
    label: "굽힘 핀",
    desc: "Ø3 × 15 mm · 숫자 한 개를 다 만들고 다음 본에서 재사용",
    unit: 118,
    ship: 0,
    href: "https://kr.misumi-ec.com/vona2/detail/221000596791/?HissuCode=HPA-3X15-SUS",
  },
  {
    key: "push",
    label: "누름봉",
    desc: "Ø1.5 × 15 mm · 끝과 손잡이 가공 별도",
    unit: 168,
    ship: 0,
    href: "https://kr.misumi-ec.com/vona2/detail/221000596791/?HissuCode=HPA-1.5X15-SUS",
  },
  {
    key: "glass",
    label: "일반 슬라이드",
    desc: "M08-660-111 · 75 × 25 mm 50장",
    unit: 4510,
    ship: 3500,
    href: "https://www.kolabshop.com/shop/item.php?it_id=1471328687",
    free: 100001,
  },
  {
    key: "board",
    label: "판지",
    desc: "1 mm · 390 × 540 mm 한 장",
    unit: 1001,
    ship: 3300,
    href: "https://www.imarket.co.kr/mobile/p/EF3361",
    free: 49500,
  },
  {
    key: "tape",
    label: "투명 테이프",
    desc: "12 mm × 20 m 리필",
    unit: 930,
    ship: 3000,
    href: "https://m.damalloffice.com/product/%ED%88%AC%EB%AA%85-3m-%EC%8A%A4%EC%B9%B4%EC%B9%98-%EB%8B%A4%EC%9A%A9%EB%8F%84-%ED%85%8C%EC%9D%B4%ED%94%84-550-%EB%A6%AC%ED%95%84-12mm-x-20m/1040/display/1/",
    free: 70000,
  },
  {
    key: "punch",
    label: "한 구멍 펀치",
    desc: "지름 6 mm · 판지 두께 허용 확인",
    unit: 4200,
    ship: 3000,
    free: 100000,
    href: "https://jhmungu.com/shop/goods_detail.php?ps_uid=94308",
  },
  {
    key: "print",
    label: "A4 인쇄",
    desc: "동네 흑백 단면 예시 · 실제 크기",
    unit: 70,
    ship: 0,
    href: "https://www.daangn.com/kr/local-profile/%ED%94%84%EB%A6%B0%ED%8A%B8%EC%B9%B4%ED%8E%98-%EC%B2%9C%ED%98%B8%EC%97%AD%EC%A0%90-ki7pjer4ruom/",
  },
  {
    key: "base",
    label: "작업판과 높이판",
    desc: "핀을 세울 나무판과 손잡이 · 평평한 1.5 mm 받침",
    unit: null,
    ship: null,
  },
  {
    key: "tool",
    label: "기본 공구와 보호구",
    desc: "선재 절단기, 평집게, 보안경, 자, 줄, 지름 측정·구멍 작업 공구",
    unit: null,
    ship: null,
  },
  { key: "tester", label: "도통계", desc: "절연과 연결을 구분할 멀티미터", unit: null, ship: null },
  {
    key: "dot",
    label: "8 × 8 LED 모듈",
    desc: "PP-A057 · MAX7219 한 개",
    unit: 1300,
    ship: 3000,
    href: "https://parts-parts.co.kr/product/pp-a057-max7219-%EB%8F%84%ED%8A%B8%EB%A7%A4%ED%8A%B8%EB%A6%AD%EC%8A%A4-%EB%AA%A8%EB%93%88-for-%EC%95%84%EB%91%90%EC%9D%B4%EB%85%B8/133/category/89/display/1/",
    free: 100000,
  },
  {
    key: "uno",
    label: "Uno R3 호환 보드",
    desc: "ATmega328P, 16 MHz · USB B 선 별도",
    unit: 2900,
    ship: 3000,
    href: "https://www.eduino.kr/product/detail.html?cate_no=24&display_group=1&product_no=59",
    group: "edu",
    free: 50000,
  },
  {
    key: "usb",
    label: "USB B 케이블",
    desc: "50 cm · 보드와 묶음",
    unit: 1000,
    ship: 3000,
    href: "https://www.eduino.kr/product/detail.html?cate_no=24&display_group=1&product_no=59",
    group: "edu",
    free: 50000,
  },
  {
    key: "lead",
    label: "저전압 연결 부품",
    desc: "연결선, 단자, 전원, 모듈 입력 핀 확인",
    unit: null,
    ship: null,
  },
  {
    key: "enamel",
    label: "에나멜 구리선 1 mm",
    desc: "UEW 100 g · 동전 시험 6.30 m, 두 코일 8.28 m 이상, 피복 지름과 굽힘 한계 확인. 옵션값과 최종 배송을 확인합니다.",
    href: "https://m.jsenamel.com/goods/goods_view.php?goodsNo=1000000005",
    unit: 10000,
    ship: 4000,
    free: 300000,
  },
  {
    key: "soleParts",
    label: "받침 일곱 부품과 얇은 조각",
    desc: "3D 출력 비용과 받침 조각, 아래 띠 실비를 합쳐 입력합니다. 빈 원통 모양만 볼 때는 필요 없습니다.",
    unit: null,
    ship: null,
  },
  {
    key: "divider",
    label: "680 Ω ¼ W 저항",
    desc: "681J · 5% 10개 묶음 한 번, 다섯 개 사용",
    href: "https://www.devicemart.co.kr/goods/view?no=879",
    unit: 165,
    ship: 2700,
    free: 66000,
    group: "device",
  },
  {
    key: "film",
    label: "220 nF 필름 축전기",
    desc: "MKT 224J · 10개 묶음 한 번, 한 개 사용",
    href: "https://www.devicemart.co.kr/goods/view?no=1431",
    unit: 1540,
    ship: 2700,
    free: 66000,
    group: "device",
  },
  {
    key: "drySupport",
    label: "절연 틀과 기둥",
    desc: "비금속 기둥 네 곳, 절연관 또는 출력물. 판지 윗면 높이는 실측합니다.",
    unit: null,
    ship: null,
  },
  {
    key: "dryWires",
    label: "측정 회로의 접속부",
    desc: "브레드보드, 1 mm 구리선에 맞는 절연 단자, 짧은 연결선과 고정구",
    unit: null,
    ship: null,
  },
  {
    key: "wind",
    label: "에나멜 구리선",
    desc: "0.5 mm 100 g · 할인 전 표시가, 피복 포함 외경 0.6 mm 이하와 순길이 45 m 이상 확인",
    unit: 8500,
    ship: 3000,
    free: 100000,
    href: "https://itempage3.auction.co.kr/DetailView.aspx?ItemNo=C289533872",
  },
  {
    key: "ic",
    label: "DRV8833 구동 보드",
    desc: "Adafruit #3297 · 네 코일을 두 묶음으로 시험",
    unit: 11880,
    group: "device",
    ship: 2700,
    free: 66000,
    href: "https://www.devicemart.co.kr/goods/view?no=1326877",
  },
  {
    key: "resistor",
    label: "4.7 Ω 5 W 저항",
    desc: "화면 합계 기준 10개, 사용 2개",
    unit: 198,
    quantity: 10,
    group: "device",
    ship: 2700,
    free: 66000,
    href: "https://www.devicemart.co.kr/goods/view?no=1282",
  },
  {
    key: "rod",
    label: "페라이트 막대",
    desc: "Fair-Rite 4061378111 · 수지 모형으로 맞춰 보고 구입, 세금은 결제 시 확인",
    unit: 3582,
    quantity: 4,
    ship: 20000,
    free: 60000,
    href: "https://www.digikey.kr/ko/products/detail/fair-rite-products-corp/4061378111/8599600",
  },
  {
    key: "charges",
    label: "수입 관련 비용",
    desc: "세금·수수료 등 결제 총액과의 차액을 확인하세요. 포함된 경우 보유로 처리합니다.",
    unit: null,
    ship: 0,
  },
  {
    key: "holder",
    label: "틀과 고정대",
    desc: "권선 틀, 받침, 지지대와 높이판, 고정구, 실, 버튼, 배선과 접합",
    unit: null,
    ship: null,
  },
  {
    key: "sense",
    label: "절연 전원과 계측기",
    desc: "5 V 전류 제한 전원, 전류·위상·발열 확인 수단",
    unit: null,
    ship: null,
  },
  {
    key: "openVial",
    label: "열린 유리병 한 개",
    desc: "삼우과학 SCV3075 · 세진과학 낱개, 캡 제외 사용. 기하 측정용이며 감압 금지",
    unit: cups[0].price,
    ship: 4000,
    free: 100000,
    group: "sejin",
    href: cups[0].shop,
  },
  ...cups.slice(1).map((s) => ({
    key: s.id,
    label: s.id + " 열린 병",
    desc: "삼우과학 " + s.width + " × " + s.height + " mm · 세진과학 낱개. 캡은 빼고 대기압에서만 측정",
    unit: s.price,
    ship: 4000,
    group: "sejin",
    free: 100000,
    href: s.shop,
  })),
  {
    key: "shellGlass",
    label: "진공용 병 몸통 가격 비교",
    desc: "DURAN pressure plus+ 100 mL · 코랩샵 DU.21810240 낱개. 218102406과의 대응, 각인과 로트 확인. 일반 GL 45 병 제외",
    unit: bottle.price,
    ship: 3500,
    group: "kolab",
    free: 100001,
    href: bottle.shop,
  },
  {
    key: "tallGlass",
    label: "진공용 병 250 mL 몸통",
    desc: "DURAN pressure plus+ 1092234 한 개. 파니랩 표시가 19,600원에 부가세 10%를 더했습니다. 배송은 기본 운임을 가정합니다.",
    unit: tallBottle.price,
    ship: 4000,
    href: tallBottle.shop,
  },
  {
    key: "strand",
    label: "붕규산 유리봉 구매분",
    desc: "Hilgenberg 7347705. 일본 판매표는 100개 한 상자에 19,200엔입니다. 필요한 수는 한 개입니다. 실제 구매 가능한 묶음의 원화 가격과 운임을 넣으세요.",
    unit: null,
    ship: null,
    href: fiberRod.shop,
  },
  {
    key: "clip",
    label: "고정부와 넓은 받침",
    desc: "유리봉을 잡을 턱과 보호 덮개, 내컵 정렬 부품과 지름 70 mm 외병을 받칠 지지대만 셉니다. 밀봉과 회수 부품은 별도 항목입니다.",
    unit: null,
    ship: null,
  },
  {
    key: "shellCap",
    label: "두 구멍 마개 가격 비교",
    desc: "DURAN 1129750 · 4 Torr 조립체 정격 미확인. 가격 비교용으로만 포함",
    unit: closure.price,
    ship: 3500,
    group: "kolab",
    free: 100001,
    href: closure.shop,
  },
  {
    key: "seal",
    label: "조립체 검증과 연결 부품",
    desc: "마개와 관, 밀봉, 밸브, 고정·회수 부품의 실제 견적 및 조립체 정격 확인. 마개가 견적에 포함되면 위 비교 행 제외",
    unit: null,
    ship: null,
  },
  {
    key: "depth",
    label: "치수 측정 도구",
    desc: "저울, 눈금자와 고정대, 끝이 둥근 수지 막대. 가진 도구의 분해능부터 확인",
    unit: null,
    ship: null,
  },
  {
    key: "outer",
    label: "시험실 외부 용기 후보",
    desc: "AS ONE 2-4920-13 · 336,000원에 부가세 10%를 가정. 적합성 검토 전 구입 보류",
    unit: 369600,
    ship: null,
    href: "https://panilab.co.kr/m/goods/view.php?gidx=50469",
  },
  {
    key: "protected",
    label: "시험실 시설 및 보호",
    desc: "가스와 산소 관리, 방호·누설·온도·광학 검사. 시험실 공동 사용 가격 확인",
    unit: null,
    ship: null,
  },
  {
    key: "sample16",
    label: "합금 16 g과 이송 여유분",
    desc: "Ga 68.5 / In 21.5 / Sn 10 · 필요한 실험 횟수와 합금 성적서, 표면 이력, 판매 묶음 확인",
    unit: null,
    ship: null,
    href: "https://hanarotr.co.kr/shop/high-purity-materials/high-purity-materials-alloys/high-purity-materials-alloys-lump/gallium-indium-tinga68-5-in21-5-sn10-lump/",
  },
  {
    key: "sample",
    label: "합금 20 g과 이송 여유분",
    desc: "Ga 68.5 / In 21.5 / Sn 10 · GA056100, 필요한 실험 횟수와 판매 묶음 확인",
    unit: null,
    ship: null,
    href: "https://hanarotr.co.kr/shop/high-purity-materials/high-purity-materials-alloys/high-purity-materials-alloys-lump/gallium-indium-tinga68-5-in21-5-sn10-lump/",
  },
  {
    key: "coilPower",
    label: "합금용 구동기와 열 차단",
    desc: "코일 한 개의 전류 제어, 전원, 방열과 독립 차단 장치의 견적을 넣습니다. 받침은 고정부와 함께 셉니다.",
    unit: null,
    ship: null,
  },
  {
    key: "drive",
    label: "합금용 구동기와 받침",
    desc: "위상 제어 전류원, 방열, 전원 차단과 독립 검출, 방호를 포함한 고정대",
    unit: null,
    ship: null,
  },
  {
    key: "amp",
    label: "20 mL 용기 후보",
    desc: "F580020 · 표시가 158,300원, 부가세 반영. 재고·도면과 사용 정격 확인 전 구매 보류",
    unit: 174130,
    group: "kolab",
    free: 100000,
    ship: 3500,
    href: "https://www.kolabshop.com/shop/item.php?it_id=F580020",
  },
  {
    key: "vessel",
    label: "밀폐 시험 설비",
    desc: "정격 용기·방호·가스·누설·전기·광학 시험",
    unit: null,
    ship: null,
  },
  {
    key: "strip",
    label: "반사 필름과 확산지",
    desc: "앞면 반사 필름 16 × 20 mm, 트레이싱지 10 × 60 mm, 검은 종이",
    unit: null,
    ship: null,
  },
  {
    key: "light",
    label: "조명과 촬영",
    desc: "약한 확산 LED와 고정할 받침, 카메라",
    unit: null,
    ship: null,
  },
  {
    key: "metal",
    label: "Ga 68.5 / In 21.5 / Sn 10",
    desc: "250 g 묶음 · GF98079777, 재고 확인 필요",
    unit: 2819080,
    group: "kolab",
    free: 100000,
    ship: 3500,
    href: "https://www.kolabshop.com/shop/item.php?it_id=980-797-77",
  },
  {
    key: "half",
    label: "같은 조성의 100 g 견적",
    desc: "Goodfellow 254-985-14 · 부가세, 운송과 재고 확인",
    unit: null,
    ship: null,
    href: "https://www.goodfellow.co.kr/en/product/gallium-indium-tin-lump-GA05-LP-000100.htm",
  },
  {
    key: "small",
    label: "소량 공급 문의",
    desc: "GA056100 · Ga 68.5 / In 21.5 / Sn 10, 29.5 g에 봉입 손실분을 더해 견적 확인",
    unit: null,
    ship: null,
    href: "https://hanarotr.co.kr/shop/high-purity-materials/high-purity-materials-alloys/high-purity-materials-alloys-lump/gallium-indium-tinga68-5-in21-5-sn10-lump/",
  },
  {
    key: "fluid",
    label: "정지형 앰플과 구동부",
    desc: "합금 봉입, 고주파 전원, 열 보호·검출·독립 차단 시험",
    unit: null,
    ship: null,
  },
]
const wire = "wire pin push glass print base tool tester"
const stator = "wind ic resistor print uno usb holder sense tool tester"
const pailSupply =
  "signalCap pailAmp pailSupply pailDivider pailGuard pailInput pailCal pailBypass pailHolder pailBoard pailBox pailPower pailMeter print"
export const budgets = [
  {
    key: "pair",
    name: "6과 9",
    supply: wire,
    print: 2,
    caption: "두 숫자와 복원각·사진 검사 본입니다. 유리 네 장, 선 두 가닥을 씁니다.",
  },
  {
    key: "pail",
    name: "전하 상자",
    supply: pailSupply,
    print: 2,
    caption:
      "멀티미터로 종이 모형과 교정 신호를 확인합니다. 저항은 최소 구매 묶음, 인쇄는 실척 도안 두 쪽입니다. 시료와 시험실 비용은 포함하지 않습니다.",
  },
  {
    key: "pailGlass",
    name: "상자와 슬라이드",
    supply: pailSupply + " sodaSlide",
    print: 2,
    caption:
      "상자용 건식 회로와 별도 주문하는 유리 한 팩입니다. 시험실의 같은 제품이 있으면 보유로 돌립니다. 합금과 시험실 비용은 별도입니다.",
  },
  {
    key: "egain",
    name: "시험실 첫 접촉",
    supply: pailSupply + " sodaSlide egain protected recovery",
    print: 2,
    caption:
      "전하 상자, 소다석회 슬라이드 한 팩과 연구용 EGaIn 한 병의 비교 견적입니다. 5 g은 판매 단위입니다. 기관에서 시료를 제공하면 보유로 표시하세요. 배송과 보호·회수 비용은 별도 확인합니다.",
  },
  {
    key: "signal",
    name: "전하 계측 교정",
    supply: "signalCap signalGear signalRef",
    print: 0,
    caption:
      "온라인 예제는 무료입니다. 실물은 신호만 교정하는 회로로, 장비가 있으면 보유를 누르세요. 시험용 합금과 유리는 포함하지 않습니다.",
  },
  {
    key: "contact",
    name: "원판 두 채널",
    supply: "signalGlass signalAlloy signalStage protected signalGear signalRef signalCap",
    print: 0,
    caption:
      "시험실용 시료 한 쌍과 계측 장비의 견적입니다. 독립 유리 여러 장은 수량을 변경하고 6장부터 유리 단가를 재확인합니다. 공동 장비·전극·재료가 시설료에 포함되면 중복 항목은 보유로 바꿉니다.",
  },
  {
    key: "twin",
    name: "열 숫자와 테두리",
    supply: wire,
    print: 6,
    caption:
      "같은 선 한 묶음과 슬라이드 한 팩으로 열 장과 앞뒤 테두리까지 만듭니다. 높이판은 두 장 필요합니다.",
  },
  {
    key: "cards",
    name: "종이 열 장",
    supply: "wire pin push board tape print base tool",
    print: 3,
    caption: "가림과 복원각만 확인합니다. 유리 대신 판지를 사용해도 전극을 만들 도구는 필요합니다.",
  },
  {
    key: "paper",
    name: "종이 64칸",
    supply: "wire board tape punch print tool tester",
    print: 1,
    caption: "종이는 무전원입니다. 도안을 보고 직접 자르고 뚫어 16선을 놓습니다.",
  },
  {
    key: "led",
    name: "5 V 표시판",
    supply: "uno usb dot lead",
    print: 0,
    caption: "보드와 케이블을 같이 주문한 것으로 계산합니다. 점 주소와 글자 방향 확인용입니다.",
  },
  {
    key: "optics",
    name: "반사광 모형",
    supply: "board tape print strip light tool",
    print: 1,
    caption:
      "종이 광학 시험용입니다. 필름을 평평하게 붙일 판과 틈을 맞출 간격자를 공구에 포함하세요. 집에 있는 재료는 보유로 바꿉니다.",
  },
  {
    key: "fit",
    name: "원통 치수",
    supply: "openVial depth",
    print: 0,
    caption:
      "열린 병에 실온의 물만 사용합니다. 무전원 치수 시험으로 유리 외경과 몸통 안지름, 바닥의 간격을 확인합니다. 비슷한 병이 있다면 구입하지 않고 먼저 재도 됩니다.",
  },
  {
    key: "vials",
    name: "열린 병 두 크기",
    supply: "SCV2660 SCV2248 depth",
    print: 0,
    caption:
      "26 × 60 mm와 22 × 48 mm 두 후보를 대기 중에서 비교합니다. 같은 판매처의 기본 배송비를 한 번 가정했습니다. 병을 다른 병에 넣거나 감압하지 않습니다.",
  },
  {
    key: "silhouette",
    name: "종이 원통",
    supply: "print tape",
    print: 1,
    caption:
      "모양만 세워 보는 한 장입니다. 집에 있는 가위와 자를 쓰고 붙일 테이프가 있다면 보유를 누릅니다. 병과 선을 사지 않습니다.",
  },
  {
    key: "sole",
    name: "한 코일 받침",
    supply: "print tape enamel soleParts tool",
    print: 3,
    caption:
      "종이 원통, 조립 단면도, W1 도안과 구리선 6.30 m, 테이프입니다. 받침 출력물 일곱 개와 조각, 도구는 실비입니다. 실물 페라이트와 전원을 쓰지 않습니다.",
  },
  {
    key: "coin",
    name: "USB 동전 두 장",
    supply: "print board tape uno usb enamel divider film drySupport dryWires tool tester",
    print: 3,
    caption:
      "100원 두 장은 회수합니다. 큰 코일만 감고 1 mm 선 6.30 m를 사용합니다. 구리선 한 묶음과 인쇄 세 장을 각각 한 번만 셉니다. 절연 턱과 덮개는 판지로 시작합니다. 두 코일 시험을 이미 했다면 공용 부품은 보유로 바꿉니다.",
  },
  {
    key: "probe",
    name: "USB 두 코일",
    supply: "print board tape uno usb enamel divider film drySupport dryWires tool tester",
    print: 3,
    caption:
      "측정용 코일 두 개의 상압 시험입니다. 금속 고리와 구동 보드, 전류 제한 전원, 병은 쓰지 않습니다. 선의 1 mm 옵션과 길이, 단자 비용을 확인하세요.",
  },
  {
    key: "bench",
    name: "구리 고리 시험",
    supply: stator,
    print: 2,
    caption:
      "대기 중 한 코일로 밀기 또는 네 코일로 돌리기 중 한 시험의 재료입니다. 배치와 기록지 두 장을 포함합니다. 회전용 지지대 도안도 인쇄하면 수량을 3으로 바꾸세요. 전류 제한 전원과 계측기, 틀과 고정대는 실비를 넣습니다.",
  },
  {
    key: "rod",
    name: "바닥 네 코일",
    supply: stator + " rod charges",
    print: 2,
    caption:
      "구리 고리에 전선을 연결하지 않고 힘을 확인합니다. 좌우 시험 도안과 기록지 두 장을 포함합니다. 회전 도안과 기록지도 인쇄하면 수량을 4로 바꿉니다. 수지 심만 시험할 때는 페라이트와 수입 비용을 같이 뺍니다. 합금과 용기는 쓰지 않습니다.",
  },
  {
    key: "lab",
    name: "바닥 구동 실증",
    supply: stator + " rod charges openVial depth sample drive outer protected",
    print: 2,
    caption:
      "치수와 구리 고리 시험부터 20 g 합금의 시설 내 시험까지 누적 견적입니다. 압력 용기는 비용 비교 후보입니다. 실험실이 용기를 포함해 견적을 주면 해당 행은 보유 처리합니다. 장기 봉입품 제작은 별도입니다.",
  },
  {
    key: "cup",
    name: "한 코일과 열린 컵",
    supply: "enamel rod charges SCV2660 depth sample16 drive protected",
    print: 0,
    caption:
      "산소를 관리하는 상압 시험실용 비교입니다. 외병, 마개와 감압 검증을 제외합니다. 합금, 제어 전원과 전용 받침, 유출 회수와 방호, 측정 장비와 시험실 비용은 보유 여부에 따라 견적을 더합니다. 일반 가정에서 합금을 열어 놓는 실험에 쓰지 않습니다.",
  },
  {
    key: "single",
    name: "한 코일과 내압병",
    supply: "enamel rod charges SCV2660 depth sample16 drive shellGlass shellCap seal protected",
    print: 0,
    caption:
      "시험실용 가상 구성입니다. 선 6.30 m를 감을 수 있는 한 묶음, 막대 한 개, 열린 내컵과 외병·마개를 셉니다. 전원, 열 차단과 실제 받침, 합금, 조립체 정격과 방호 비용을 확인하기 전에는 구입하지 않습니다. 무전원 종이 모형이나 네 코일 비교액은 더하지 않습니다.",
  },
  {
    key: "fiber",
    name: "유리봉과 250 mL 외병",
    supply:
      "enamel rod charges SCV2660 depth sample16 coilPower tallGlass strand clip shellCap seal protected",
    print: 0,
    caption:
      "시험실 비교용입니다. 국내에서 가격을 확인한 몸통과 참고용 마개는 판매처가 달라 배송비를 따로 셉니다. 봉, 고정부, 넓은 받침과 정격 밀봉의 견적은 비워 두었습니다. 지름 68 mm 받침에는 이 외병을 올리지 마세요.",
  },
  {
    key: "shell",
    name: "내압병 가격 비교",
    supply: stator + " rod charges SCV2660 depth sample drive shellGlass shellCap seal protected",
    print: 2,
    caption:
      "SCV2660 한 개와 구리 고리 시험, 내압병과 별매 마개를 더한 비교입니다. 병과 마개는 같은 배송으로 가정합니다. 압력과 치수 적합성이 미확인이므로 구매는 보류합니다. 다른 정격 조립체를 견적받으면 중복 품목은 빼고 입력하세요.",
  },
  {
    key: "neon",
    name: "네온 실증",
    supply: wire + " vessel",
    print: 6,
    caption:
      "공용 장비나 시험실 사용료를 추가합니다. 압력 경계, 전원, 가스, 안전장치와 계측을 포함해 견적을 받아야 합니다.",
  },
  {
    key: "alloy",
    name: "옆면 구동 실증",
    supply: stator + " amp metal fluid vessel",
    print: 2,
    caption:
      "옆면 코일 비교안의 누적 비용입니다. 합금은 약 29.5 g이 필요하지만 250 g 판매 묶음으로 계산합니다. 소분 견적이 있으면 구매 수량과 단가를 함께 바꾸세요.",
  },
  {
    key: "small",
    name: "소분 문의",
    supply: stator + " amp small fluid vessel",
    print: 2,
    caption:
      "국내 업체에 1회 봉입분을 요청하는 가정입니다. 최소 주문량과 가격은 공개되지 않았습니다. 용기와 합금이 한 견적으로 오면 별도 용기 금액이 두 번 들어가지 않게 조정합니다.",
  },
  {
    key: "quote",
    name: "100 g 견적",
    supply: stator + " amp half fluid vessel",
    print: 2,
    caption:
      "같은 조성의 100 g을 국내 조달할 때의 대안입니다. 단가가 비어 있으면 예산을 판정하지 않습니다.",
  },
]
export function initialize(id: string) {
  const model = budgets.find((a) => a.key === id)!
  return parts
    .filter((a) => model.supply.split(" ").includes(a.key))
    .map((a) => ({
      ...a,
      quantity:
        a.key === "signalCap" && ["pail", "pailGlass", "egain"].includes(id)
          ? 2
          : a.key === "rod" && (id === "single" || id === "cup" || id === "fiber")
            ? 1
            : a.key === "print"
              ? model.print
              : a.key === "pin"
                ? id === "cards"
                  ? 6
                  : id === "pair"
                    ? 9
                    : 11
                : a.quantity || 1,
    }))
}
export function valueOf(item: Item, e?: Input): Input {
  return e || { own: false, qty: item.quantity || 1, price: item.unit ?? "", fee: item.ship ?? "" }
}
export function total(items: Item[], edits: Ledger) {
  let cost = 0,
    ship = 0
  const fees = new Map<string, { cost: number; charge: number; free: number }>()
  const unknown: string[] = []
  for (const item of items) {
    const e = valueOf(item, edits[item.key])
    if (e.own) continue
    const k = item.group || item.key
    const g = fees.get(k) ?? { cost: 0, charge: 0, free: item.free ?? Infinity }
    const missing = e.qty === "" || e.price === "" || +e.qty <= 0
    if (missing || e.fee === "") unknown.push(item.label)
    if (!missing) {
      const v = Number(e.qty) * Number(e.price)
      cost += v
      g.cost += v
    }
    g.charge = Math.max(g.charge, Number(e.fee))
    fees.set(k, g)
  }
  for (const f of fees.values()) if (f.cost < f.free) ship += f.charge
  return { cost, ship, known: cost + ship, unknown }
}
