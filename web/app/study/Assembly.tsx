"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { base, Icon } from "../lab/ui";
import fusion from "../gallium/fusion.json";
import PulseStrip from "./PulseStrip";
import patchLight from "../gallium/patch-light.json";
import type { Kind, Assembly as Api, Setting } from "./engine";
import s from "./study.module.css";
import {end as releaseEnd, stills as releaseShots, reading as releaseAt} from "./turnTime";
import {transitShots,timing,centreTime,transit as transitAt} from "./transitTime";
import { ringGaps } from "./ringGaps";

const lensTimes = [1430,1430,1430,1430,1430,0,1430,5800];

export const subjects = {
  loupe: {
    url: "/gallium/loupe", name: "은빛 방울을 키우는 관찰대",
    image: "loupe-whole-1430",
    shots: ["loupe-whole-1430","loupe-station-1430","loupe-face-1430","loupe-parts-1430","loupe-detail-1430","loupe-eye-0","loupe-eye-1430","loupe-eye-5800"],
    steps: ["관찰대","거울 포함","정면","분해","반사 띠","출발","1.43초","5.80초"],
  },
  transit: {
    url:"/gallium/transit", name:"기름 속을 가로지르는 방울",
    image:"transit-whole-1430", shots:["transit-whole-1430","transit-detail-5800","transit-face-0","transit-face-900","transit-face-1430","transit-face-5800"],
    steps:["전체","아래쪽 반사","출발","0.90초","1.43초","5.80초"],
  },
  turn: {
    url: "/gallium/turn", name: "유리에서 물러나는 방울",
    image: "turn-whole-3400", shots: ["turn-whole-3400","turn-detail-5600","turn-face-0","turn-face-1713","turn-face-5000","turn-face-5633"],
    steps: ["전체","끝의 반사광","시작","1.71초","5초","5.63초"],
  },
  quiet:{
    url:"/gallium/relax",name:"고정식 감지기 · 두 선",
    image:"quiet-whole-0",shots:["quiet-whole-0","quiet-bare-0","quiet-open-0","quiet-macro-0","vane-copper-0","vane-rear-0"],
    steps:["전체","받침 안쪽","분해","방울 표면","기판 앞면","기판 뒷면"],
  },
  coin:{
    url:"/gallium/relax",name:"고정식 감지기 · 한 선",
    image:"coin-bare-0",shots:["coin-bare-0","coin-copper-0","coin-rear-0"],
    steps:["받침 안쪽","기판 앞면","기판 뒷면"],
  },
  vane:{
    url:"/gallium/vane",name:"유리 아래를 오가는 차폐판",
    image:"vane-bare-30",shots:["vane-bare-30","vane-whole-0","vane-whole-30","vane-open-0","vane-macro-0","vane-copper-0","vane-rear-0"],
    steps:["덮개 안쪽","닫힘","열림","분해","방울 표면","기판 앞면","기판 뒷면"],
  },
  through: {
    url:"/gallium/pass",name:"두 전극 사이를 지나는 방울",
    image:"through-whole-45",shots:["through-whole-45","through-open-45","through-profile-25","through-profile-45","through-profile-65"],
    steps:["전체","분해","2.5 mm","4.5 mm","6.5 mm"],
  },
  memory: {
    url:"/gallium/memory",name:"오일 속 방울과 세 전극",
    image:"memory-whole-28800",shots:["memory-whole-28800","memory-open-28800","memory-face-28800"],
    steps:["전체","분해","바닥과 반사광"],
  },
  settled: {
    url:"/gallium/park", name:"유리 위에 멈춘 방울",
    image:"settled-detail-28800",shots:["settled-detail-28800","settled-whole-28800","settled-profile-0","settled-profile-60","settled-profile-28800"],
    steps:["반사광","유리조","처음","1분","8시간"],
  },
  oildrum: {
    url:"/gallium/season",name:"4 mm 방울과 온도",
    image:"oildrum-pair-1200",shots:["oildrum-pair-1200","oildrum-front-1200","oildrum-face-1200"],
    steps:["두 막","전체","방울"],
  },
  orbitpair: {
    url:"/gallium/center",name:"두 막으로 돌아오는 방울",
    image:"orbitpair-pair-120",shots:["orbitpair-pair-120","orbitpair-front-120","orbitpair-open-120","orbitpair-vent-120","orbitpair-face-120"],
    steps:["두 막","전체","분해","보호판 구멍","방울"],
  },
  orbit: {
    url:"/gallium/orbit",
    name:"은빛 방울의 궤도",
    image:"orbit-front-105",
    shots:["orbit-front-105","orbit-face-105","orbit-macro-105","orbit-air-105","orbit-open-105","orbit-side-105"],
    steps:["전체","정면","반사광","기포 대조","분해","구동부"],
  },
  annular: {
    url: "/gallium/annular",
    name: "유리 아래 동심원 센서",
    image: "annular-macro-20",
    shots: [
      "annular-macro-20",
      "annular-front-20",
      "annular-open-20",
      "annular-copper-20",
      "annular-rear-20",
    ],
    steps: ["유리와 기판", "조립", "분해", "전극 면", "배선 면"],
  },
  sleeve: {
    url: "/gallium/sleeve",
    name: "두 띠로 읽는 유리관",
    image: "sleeve-macro-20",
    shots: ["sleeve-macro-20", "sleeve-front-20", "sleeve-open-20", "sleeve-aperture-140", "sleeve-side-320"],
    steps: ["아래 틈", "조립", "분해", "0.3 mm 창", "낙하 중"],
  },
  bounce: {
    url: "/gallium/bounce",
    name: "충돌 전후의 방울",
    image: "bounce-macro-20",
    shots: [
      "bounce-macro-20",
      "bounce-front-20",
      "bounce-open-20",
      "bounce-inside-20",
      "bounce-near-20",
      "bounce-side-320",
    ],
    steps: ["바닥 가까이", "조립", "분해", "바닥 전극", "늘어난 방울", "낙하 중"],
  },
  split: {
    url: "/gallium/split",
    name: "두 방울의 유도 대전",
    image: "split-front-28",
    shots: [
      "split-front-28",
      "split-open-28",
      "split-macro-28",
      "split-side-28",
      "split-posts-28",
      "split-track-0",
      "split-track-12",
      "split-track-20",
      "split-track-28",
    ],
    steps: ["전체", "분해", "반사광", "유리 사이", "받침", "출발", "6 mm", "10 mm", "14 mm"],
  },
  board: {
    url: "/gallium/board",
    name: "유리 밖 감지 기판",
    image: "board-front-108",
    shots: [
      "board-front-108",
      "board-open-108",
      "board-macro-108",
      "board-rear-108",
      "board-side-108",
      "board-rim-0",
      "board-rim-1",
      "board-rim-2",
      "board-rim-3",
    ],
    steps: [
      "같은 기판 두 장",
      "층 분리",
      "감지 고리",
      "배선과 단자",
      "옆에서 본 방울",
      "현재 단면",
      "접촉선 고정",
      "위만 후퇴",
      "양쪽 후퇴",
    ],
  },
  rings: {
    url: "/gallium/rings",
    name: "동심원 전극",
    image: "rings-front-30",
    shots: [
      "rings-front-30",
      "rings-open-30",
      "rings-macro-30",
      "rings-side-20",
      "rings-side-25",
      "rings-side-30",
    ],
    steps: ["조립", "분해", "윗면 전극", "2.0 mm", "2.5 mm", "3.0 mm"],
  },
  bridge: {
    url: "/gallium/bridge",
    name: "두 유리 사이",
    image: "bridge-mask-3",
    shots: [
      "bridge-front-3",
      "bridge-mask-3",
      "bridge-open-3",
      "bridge-rest-3",
      "bridge-bare-3",
      "bridge-side-3",
      "bridge-macro-3",
      "bridge-macro-9",
    ],
    steps: ["조립 상태", "관찰창", "층별 구조", "첫 자리", "경로", "옆면", "두 면 접촉", "한 면 접촉"],
  },
  reader: {
    url: "/gallium/reader",
    name: "세 판으로 읽기",
    image: "reader-macro",
    shots: ["reader-open", "reader-1", "reader-macro", "reader-pads"],
    steps: ["층별 구조", "조립 상태", "방울과 세 판", "구리 전극"],
  },
  pressure: {
    url: "/gallium/pressure",
    name: "방울과 막",
    image: "pressure-1",
    shots: ["pressure-1", "pressure-open", "pressure-side", "pressure-macro", "pressure-slot"],
    steps: ["막을 누를 때", "층별 구조", "옆면", "지름 0.10 mm", "지름 0.15 mm"],
  },
  mirror: {
    url: "/gallium/sign",
    name: "양면 전극",
    image: "mirror-open",
    shots: ["mirror-open", "mirror-1", "mirror-macro", "mirror-side"],
    steps: ["층별 구조", "양쪽 패턴", "배선", "판 사이 틈"],
  },
  bubble: {
    url: "/prism/bubble",
    name: "기포와 빛",
    image: "bubble-open",
    shots: [
      "bubble-open",
      "bubble-room",
      "bubble-front",
      "bubble-macro",
      "bubble-bands",
      "bubble-metal",
      "bubble-edge",
      "bubble-reflect",
      "bubble-white",
    ],
    steps: ["분해", "책상 위", "정면", "농도 조절", "두 줄", "금속 기준", "사선", "반사광만", "흰 면"],
  },
  pulse: {
    url: "/gallium/pulse",
    name: "한 번의 섬광",
    image: "pulse-macro-5",
    shots: ["pulse-macro-5", "pulse-side-5", "pulse-long-5"],
    steps: ["시간별 광원", "측면 · 최댓값", "위쪽 · 최댓값"],
  },
  patch: {
    url: "/gallium/patch",
    name: "방울과 자국",
    image: "patch-macro-6",
    shots: [
      "patch-macro-6",
      "patch-macro-0",
      "patch-macro-7",
      "patch-long-10",
      "patch-long-14",
      "patch-side-6",
      "patch-dark-0",
      "patch-front-0",
    ],
    steps: [
      "2 mm · 20 Torr",
      "0 mm · 20 Torr",
      "2 mm · 40 Torr",
      "4 mm · 20 Torr",
      "8 mm · 20 Torr",
      "2 mm 옆면",
      "발광 끔",
      "시험판",
    ],
  },
  flare: {
    url: "/gallium/back",
    name: "유리 뒤 간격",
    image: "flare-open",
    shots: [
      "flare-open",
      "flare-front",
      "flare-dark",
      "flare-macro-1",
      "flare-macro-6",
      "flare-macro-11",
      "flare-macro-16",
      "flare-side-6",
      "flare-side-16",
    ],
    steps: [
      "분해",
      "조립",
      "기준광",
      "앞 0.05 mm",
      "앞 1.60 mm",
      "뒤 0.05 mm",
      "뒤 1.60 mm",
      "앞 사선",
      "뒤 사선",
    ],
  },
  comb: {
    url: "/planar/comb",
    name: "두 행과 다섯 열의 네온",
    image: "comb-desk",
    shots: ["comb-desk","comb-night","comb-face","comb-detail","comb-open","comb-spring"],
    steps: ["책상 위","어두운 방","전극 모듈","숫자 8","분해","열팽창 스프링"],
  },
  emitter: {
    url: "/planar/electrons",
    name: "저전압 발광 분포",
    image: "emitter-4",
    shots: [
      "emitter-4",
      "emitter-1",
      "emitter-3",
      "emitter-6",
      "emitter-20",
      "emitter-30",
      "emitter-room",
      "emitter-close",
    ],
    steps: ["네 줄", "한 줄", "세 줄", "여섯 줄", "20 V", "30 V", "책상 위", "근접"],
  },
  bench: {
    url: "/gallium/optics",
    name: "편광 시험대",
    image: "bench-1",
    shots: ["bench-1", "bench-side", "bench-macro", "bench-room"],
    steps: ["구성", "정면", "귀환 경로", "책상 위"],
  },
  fixture: {
    url: "/planar/fixture",
    name: "무전원 고정구",
    image: "fixture-5",
    shots: [
      "fixture-5",
      "fixture-6",
      "fixture-macro",
      "fixture-0",
      "fixture-1",
      "fixture-2",
      "fixture-3",
      "fixture-4",
    ],
    steps: ["조립", "분해", "왼쪽 받침", "판 위치", "발 고정", "분리 후", "받침", "망 위치"],
  },
  p10: {
    url: "/planar",
    name: "평면 닉시관",
    image: "p10-8",
    shots: ["p10-8", "p10-side", "p10-open", "p10-macro", "p10-room", "p10-close"],
    steps: ["정면", "측면", "절단 전", "확대", "책상 위", "전극 근접"],
  },
  gallium: {
    url: "/gallium",
    name: "액체 금속",
    image: "gallium-1",
    shots: ["gallium-1", "gallium-side", "gallium-open", "gallium-macro", "gallium-room", "gallium-close"],
    steps: ["정면", "측면", "분해", "확대", "책상 위", "반사광"],
  },
  single: {
    url: "/prism/lens",
    name: "물방울 렌즈",
    image: "single-side",
    shots: ["single-side", "single-front", "single-macro-6", "single-plain-6"],
    steps: ["구성", "정면", "줄무늬", "흰 종이"],
  },
  prism: {
    url: "/prism",
    name: "프리즘 조명",
    image: "prism-78",
    shots: ["prism-78", "prism-side", "prism-off", "prism-macro", "prism-room", "prism-close"],
    steps: ["정면", "측면", "빈 틈", "확대", "책상 위", "두 갈래"],
  },
};
const initial: Setting = {
  fusion: -1,
  digit: 8,
  x: 0,
  expanded: 0,
  clear: false,
  focus: false,
  isolate: false,
  far: true,
  torr: 20,
  side: "top",
};
export function Subjects({ active }: { active: string }) {
  return (
    <div className={s.subjects} aria-label="관찰 대상">
      {Object.entries(subjects).map(([id, v]) => (
        <Link key={id} href={"/viewer?model=" + id} aria-current={id === active ? "page" : undefined}>
          {v.name}
        </Link>
      ))}
      <Link href="/gallium/bowl#view">거울 속 여섯 방울</Link>
      <Link href="/gallium/cups#rig">방울과 유리판 · 왕복</Link>
      <Link href="/gallium/peel#view">유리에서 박리</Link>
      <Link href="/gallium/stagger#rig">엇갈린 감지선</Link>
      <Link href="/viewer?model=nixie" aria-current={active === "nixie" ? "page" : undefined}>
        적층 닉시관
      </Link>
      <Link href="/viewer?model=baro" aria-current={active === "baro" ? "page" : undefined}>
        구리 비교군
      </Link>
    </div>
  );
}
export default function Assembly({
  kind,
  digit = 8,
  rays = false,
  rim,
}: {
  kind: Kind;
  digit?: number;
  rays?: boolean;
  rim?: number;
}) {
  const pressure = kind === "pressure",
    reader = kind === "reader",
    bridge = kind === "bridge",
    rings = kind === "rings",
    board = kind === "board",
    split = kind === "split",
    sleeve = kind === "sleeve",
    quiet = kind === "quiet" || kind === "coin",
    vane = kind === "vane" || quiet,
    through = kind === "through", cell=through || kind === "memory",
    loupe=kind==="loupe",travel=kind==="transit"||loupe,turn = kind === "turn" || travel, settled = kind === "settled" || cell || turn,
    oil = kind === "oildrum", two = oil || kind === "orbitpair",
    wheel = kind === "orbit" || two,
    annular = kind === "annular",
    bounce = kind === "bounce" || sleeve || annular,
    opposed = kind === "mirror",
    bubble = kind === "bubble",
    flare = kind === "flare",
    patch = kind === "patch",
    pulse = kind === "pulse",
    comb = kind === "comb",
    emission = kind === "emitter" || comb,
    panel = kind === "p10",
    metal = kind === "gallium",
    fit = kind === "fixture",
    bench = kind === "bench";
  const def = subjects[kind];
  const start = {
    ...initial,
    digit,
    ...(patch ? { x: 2, focus: true } : {}),
    ...(pulse ? { x: 2, focus: true, tick: 5 } : {}),
    ...(opposed ? { clear: true, expanded: 80 } : {}),
    ...(reader ? { clear: true, expanded: 52, x: 5 } : {}),
    ...(bridge ? { x: 2, gap: 3 } : {}),
    ...(rings ? { gap: 3 } : {}),
    ...(split ? { x: 14 } : {}),
    ...(travel?{x:transitShots[0],tick:0}:turn ? {x:releaseShots[0]} : {}),
    ...(through ? {x:4.5} : {}),
    ...(vane ? {x:30, clear:kind !== "quiet"} : {}),
    ...(bounce ? { x: 2, stretch: 1 } : {}),
    ...(wheel ? {x:oil?1200:two?120:60}:{}),
    ...(board
      ? { expanded: rays || rim !== undefined ? 0 : 82, rays, clear: rays, rim, focus: rim !== undefined }
      : {}),
  };
  const [setting, set] = useState(start),
    [shot, pick] = useState(rim === undefined ? 0 : rim + 5),
    [status, mode] = useState<"wait" | "load" | "ready" | "failed" | "photo">("wait");
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const current = useRef(setting);
  const url = base + "/optics/" + kind + ".glb";
  const update = (o: Partial<Setting>) => set((v) => ({ ...v, ...o }));
  useEffect(() => {
    current.current = setting;
    api.current?.change(setting);
  }, [setting]);
  const interactive = status !== "photo" && status !== "failed";
  const [playing,play]=useState(false);
  const [speed,scale]=useState(1);
  const release = turn && !travel ? releaseAt(setting.x) : undefined;
  const passenger=travel ? transitAt(setting.x,setting.tick===1) : undefined;
  const stopAt=travel ? timing(setting.tick===1).end : releaseEnd;
  useEffect(()=>{
    if (!turn || !playing || status!=="ready") return;
    let then=performance.now(), frame=0, pos=current.current.x;
    const animate=(now:number)=>{
      const dt=Math.max(0,Math.min(120,now-then));
      then=now;
      pos=travel ? Math.min(stopAt,pos+dt) : pos<5600? Math.min(5600,pos+dt):Math.min(releaseEnd,pos+dt*(releaseEnd-5600)/1000);
      set(v=>({...v,x:pos}));
      if(pos<stopAt)frame=requestAnimationFrame(animate);
      else play(false);
    };
    frame=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(frame);
  },[turn,playing,status,stopAt,travel]);
  useEffect(()=>{
    if (!wheel || !playing || status!=="ready") return;
    let then=performance.now(),frame=0;
    const render=(time:number)=>{
      const dt=Math.min(120,Math.max(0,time-then));
      then=time;
      set(v=>({...v,x:two?(v.x+dt*.01*speed)%3000:(v.x+dt*.02)%147}));
      frame=requestAnimationFrame(render);
    };
    frame=requestAnimationFrame(render);
    return ()=>cancelAnimationFrame(frame);
  },[wheel,two,speed,playing,status]);
  useEffect(() => {
    if (!interactive || !host.current) return;
    const div = host.current;
    const controller = new AbortController();
    const fail = () => {
      if (!controller.signal.aborted) mode("failed");
    };
    let started = false;
    async function start() {
      if (started) return;
      started = true;
      mode("load");
      const load = async (file: string) => {
        const response = await fetch(file, { signal: controller.signal });
        if (!response.ok) throw Error("model");
        return response.arrayBuffer();
      };
      const [bundle, model, field, light] = await Promise.all([
        import("./engine"),
        load(url),
        kind === "turn" || kind === "transit" || kind === "loupe" ||
        kind === "emitter" || kind === "comb" ||
        kind === "flare" ||
        kind === "gallium" ||
        kind === "patch" ||
        kind === "pulse" ||
        kind === "bridge" ||
        kind === "rings"
          ? load(base + "/optics/" + (kind==="loupe"?"transit":kind) + ".bin")
          : undefined,
        [
          "comb",
          "reader",
          "gallium",
          "flare",
          "patch",
          "pulse",
          "pressure",
          "bridge",
          "rings",
          "board",
          "split",
          "bounce",
          "sleeve",
          "annular",
          "orbit",
          "orbitpair",
          "oildrum",
          "turn",
          "transit",
          "loupe",
          "settled",
          "memory",
          "through",
          "vane",
          "quiet",
          "coin",
        ].includes(kind)
          ? load(base + "/optics/artist_workshop_2k.hdr").catch(() => undefined)
          : undefined,
      ]);
      const engine = await bundle.assembly(div, kind, model, controller.signal, fail, field, light);
      if (!engine) return;
      if (controller.signal.aborted) {
        engine.dispose();
        return;
      }
      api.current = engine;
      engine.change(current.current);
      if (kind === "annular" && current.current.isolate) engine.look(current.current.rear ? 4 : 3);
      if (vane && current.current.isolate) engine.look(current.current.rear ? 3 : 2);
      if ((kind === "turn" || kind === "transit" || kind === "loupe") && current.current.focus) engine.look(1);
      if (vane && current.current.focus) engine.look(1);
      if (kind === "board" && current.current.rim !== undefined) engine.look(2);
      mode("ready");
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          start().catch(fail);
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(div);
    return () => {
      observer.disconnect();
      controller.abort();
      api.current?.dispose();
      api.current = null;
    };
  }, [url, kind, interactive]);
  const image =
    pulse && shot === 0
      ? "pulse-macro-" + (setting.tick ?? 5)
      : panel && shot === 0
        ? "p10-" + setting.digit
        : def.shots[shot];
  return (
    <div className={s.viewer}>
      <div className={s.tools}>
        <div className="picks">
          <button
            aria-pressed={interactive}
            onClick={() => {
              if (!interactive) mode("wait");
            }}
          >
            자유 회전
          </button>
          <button aria-pressed={!interactive} onClick={() => {play(false);mode("photo")}}>
            광선 추적
          </button>
        </div>
        <a className="btn" download href={url}>
          <Icon name="download" size={15} />
          GLB
        </a>
      </div>
      <div className={s.canvas}>
        <div ref={host} className={s.host} />
        {status !== "ready" && (
          <img src={base + "/optics/" + image + ".webp"} alt={def.name + " " + def.steps[shot]} />
        )}
        {status === "load" && <span role="status">모형을 불러오는 중</span>}
        {status === "ready" && (
          <div className={s.zoom}>
            <button aria-label="크게 보기" onClick={() => api.current?.zoom(0.78)}>
              ＋
            </button>
            <button aria-label="작게 보기" onClick={() => api.current?.zoom(1.27)}>
              −
            </button>
            <button
              aria-label="관찰 초기화"
              onClick={() => {
                play(false);
                set(start);
                api.current?.look(rim === undefined ? 0 : 2);
              }}
            >
              <Icon name="reset" size={17} />
            </button>
          </div>
        )}
      </div>
      {status === "failed" && (
        <p role="status" className="hint">
          이 환경에서 3D 모형을 불러오지 못해 광선 추적 장면을 열었습니다. 자유 회전으로 다시 시도할 수
          있습니다.
        </p>
      )}
      <div className={s.deck}>
        {interactive ? (
          <>
            <div className="picks">
              {loupe && <button aria-pressed={!!setting.rear && !setting.focus && !setting.isolate} onClick={()=>{
                play(false);
                const rear=!setting.rear||setting.focus||setting.isolate;
                update({rear,focus:false,isolate:false,expanded:0});pick(rear?1:0);api.current?.look(0);
              }}>거울 받침</button>}
              {passenger && <>
               <button aria-pressed={playing} onClick={()=>{
                if(!playing){
                 update({expanded:0,focus:true,x:setting.x>=stopAt?0:setting.x});
                 api.current?.look(1);
                }
                play(!playing);
               }}>{playing?"이동 멈춤":"방울 이동"}</button>
               {["표면 고정","표면 자유"].map((label,k)=><button key={label} aria-pressed={setting.tick===k} onClick={()=>{
                play(false);update({tick:k,x:Math.min(setting.x,timing(k===1).end),expanded:0,focus:true});api.current?.look(1);
               }}>{label}</button>)}
               {["출발","중앙","바닥 앞"].map((label,i)=><button key={label} onClick={()=>{
                const next=[0,centreTime(setting.tick===1),stopAt][i];
                play(false);update({x:next,expanded:0,focus:true});api.current?.look(1);
               }}>{label}</button>)}
              </>}
              {turn && !travel && <>
                <button aria-pressed={playing} onClick={()=>{
                  if (!playing) {
                    update({expanded:0,focus:true,x:setting.x>=releaseEnd||setting.x===3400 ? 0:setting.x});
                    api.current?.look(1);
                  }
                  play(!playing);
                }}>{playing?"떼기 멈춤":"방울 떼기"}</button>
                {[[0,"시작"],[1713,"최소 틈"],[5600,"마지막 35 ms"],[5633,"0.1 mm"]].map(([x,label],i)=>
                  <button key={x} aria-pressed={setting.x===+x} onClick={()=>{
                    play(false);pick([2,3,1,5][i]);update({x:+x,expanded:0,focus:true});
                    api.current?.look(1);
                  }}>{label}</button>)}
              </>}
              {vane && !quiet && [0,30].map((x,i)=><button key={x} aria-pressed={setting.x===x && !setting.isolate && !setting.expanded}
                onClick={()=>{update({x,isolate:false,expanded:0,focus:false});pick(setting.clear && i ? 0 : i+1);api.current?.look(0)}}>{i?"셔터 열기":"셔터 닫기"}</button>)}
              {through && [2.5,4.5,6.5].map((x,i)=><button key={x} aria-pressed={setting.x===x && !setting.expanded}
                 onClick={()=>{update({x,expanded:0,isolate:false});pick(i+2);api.current?.look(1)}}>{x} mm</button>)}
              {bounce &&
                [32, 14, 2, 2.5].map((v, i) => (
                  <button
                    key={i}
                    aria-pressed={setting.x === v && !setting.expanded}
                    onClick={() => {
                      update({ x: v, expanded: 0, isolate: false, clear: v === 14, focus: v <= 2.5 });
                      pick(
                        annular
                          ? v > 3
                            ? 1
                            : 0
                          : sleeve
                            ? v === 32
                              ? 4
                              : v === 14
                                ? 3
                                : 0
                            : v === 32
                              ? 5
                              : 0,
                      );
                    }}
                  >
                    {v} mm
                  </button>
                ))}
              {(annular || vane) &&
                ["기판 앞면", "기판 뒷면"].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={setting.isolate && !!setting.rear === !!i}
                    onClick={() => {
                      update({ isolate: true, rear: !!i, expanded: 0, focus: false, clear: false });
                      pick((quiet?kind==="quiet"?4:1:vane?5:3) + i);
                      api.current?.look(i + (vane?2:3));
                    }}
                  >
                    {v}
                  </button>
                ))}
              {split &&
                [0, 6, 10, 14].map((v, i) => (
                  <button
                    key={i}
                    aria-pressed={setting.x === v && !setting.expanded && setting.clear}
                    onClick={() => {
                      update({ x: v, expanded: 0, clear: true, isolate: false });
                      pick(i + 5);
                    }}
                  >
                    {i ? v + " mm" : "출발"}
                  </button>
                ))}
              {bridge &&
                [-12, 2, 12].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={setting.x === v && !setting.isolate}
                    onClick={() =>
                      update({ x: v, clear: i !== 1, expanded: 0, isolate: false, focus: false })
                    }
                  >
                    {["첫 자리", "관찰창", "도착점"][i]}
                  </button>
                ))}
              {reader &&
                [5, 2, 1, 0.4].map((v) => (
                  <button
                    key={v}
                    aria-pressed={v === setting.x}
                    onClick={() => update({ x: v, expanded: 0, clear: false, isolate: false, focus: false })}
                  >
                    틈 {v} mm
                  </button>
                ))}
              {wheel && <>
                <button aria-pressed={playing} onClick={()=>{update({expanded:0});play(!playing)}}>{playing?"궤도 멈춤":"궤도 재생"}</button>
                {two && <button aria-pressed={speed===5} onClick={()=>scale(speed===1?5:1)}>5배속</button>}
                <button onClick={()=>{api.current?.look(3)}}>뒤에서</button>
              </>}
              {(opposed || reader || rings || board || split || bounce || wheel || settled || vane) && (
                <button
                  onClick={() => {
                    if(turn)play(false);
                    update({ expanded: 0, clear: false, isolate: false, focus: false, ...(loupe?{rear:false}:{}) });
                    if (split || bounce || wheel || settled || vane) api.current?.look(0);
                  }}
                >
                  조립 상태
                </button>
              )}
              {board && (
                <button
                  aria-pressed={!!setting.rays && !setting.isolate}
                  onClick={() =>
                    update({
                      rays: !setting.rays || setting.isolate,
                      rim: undefined,
                      isolate: false,
                      clear: true,
                      expanded: 0,
                      focus: false,
                    })
                  }
                >
                  유리 속 광선
                </button>
              )}
              {(loupe ? ["전체","정면","윗면","옆면","뒷면"] : cell || vane ? ["전체","정면","윗면","밑면"] : settled ? ["전체","정면","윗면"] : rings || board || split ? ["전체", "윗면", "측면"] : ["전체", "정면", "측면"]).map((v, i) => (
                <button
                  key={i}
                  onClick={() => {
                    if (annular) update({ isolate: false });
                    api.current?.look(i);
                  }}
                >
                  {v}
                </button>
              ))}
              <button
                aria-pressed={setting.clear}
                onClick={() => {
                  if(vane){update({clear:!setting.clear,isolate:false,focus:false});pick(quiet ? kind==="coin" || setting.clear?0:1 : setting.clear ? setting.x>=15?2:1 : 0);api.current?.look(0);}
                  else update({ clear: !setting.clear, ...(annular ? { isolate: false } : {}) });
                }}
              >
                {loupe ? "광학 유리 숨기기" : vane ? (setting.clear?"덮개 올리기":"덮개 걷기") : cell ? "유리 숨기기" : settled ? "유리조 숨기기":wheel ? "투명창 숨기기" : bounce
                  ? "바깥 막과 띠 숨기기"
                  : rings || board || split
                    ? "윗판 숨기기"
                    : bridge
                      ? "가림판 숨기기"
                      : pressure
                        ? "누름대 숨기기"
                        : reader
                          ? "틀과 덮개 숨기기"
                          : opposed
                            ? "차폐판 숨기기"
                            : bubble
                              ? "병 숨기기"
                              : patch || pulse
                                ? "눈금 숨기기"
                                : flare
                                  ? "윗유리 숨기기"
                                  : kind === "single"
                                    ? "프리즘 숨기기"
                                    : kind === "prism"
                                      ? "앞 프리즘 숨기기"
                                      : "덮개 숨기기"}
              </button>
              <button
                aria-pressed={setting.isolate}
                onClick={() => {
                  update({ isolate: !setting.isolate, ...(board || annular || vane ? { focus: false } : {}) });
                  if (vane) api.current?.look(!setting.isolate ? (setting.rear ? 3 : 2) : 0);
                  if (annular) api.current?.look(!setting.isolate ? (setting.rear ? 4 : 3) : 0);
                }}
              >
                {vane ? "기판만" : settled ? "방울만":wheel ? "회전부만" : annular
                  ? "기판만"
                  : bounce
                    ? "전극과 방울만"
                    : split
                      ? "전극과 두 방울"
                      : board
                        ? "기준·감지 배선"
                        : rings
                          ? "원판·고리와 방울"
                          : bridge
                            ? "방울만"
                            : pressure
                              ? "막과 방울만"
                              : reader
                                ? "세 전극만"
                                : opposed
                                  ? "신호 전극만"
                                  : bubble
                                    ? "기포만"
                                    : flare || patch || pulse
                                      ? "방울과 유리만"
                                      : bench
                                        ? "광로만"
                                        : panel || fit || emission
                                          ? "전극만"
                                          : metal
                                            ? "방울과 센서만"
                                            : kind === "single"
                                              ? "방울만"
                                              : "유로만"}
              </button>
              <button
                aria-pressed={setting.focus}
                onClick={() => {
                  if(turn){update({focus:!setting.focus});api.current?.look(setting.focus?0:1);}
                  else if(vane){update({focus:!setting.focus, isolate:false,clear:false,expanded:0});pick(quiet ? (kind==="coin" || setting.focus?0:3) : setting.focus?setting.x>=15?2:1:4);api.current?.look(setting.focus?0:1);}
                  else update({ focus: !setting.focus, ...(annular ? { isolate: false } : {}) });
                }}
              >
                {settled || vane ? "방울 확대": bubble
                  ? "기포 따라가기"
                  : bench
                    ? "귀환 프리즘"
                    : wheel || metal || bridge || rings || split || bounce
                      ? "방울 따라가기"
                      : "근접 보기"}
              </button>
            </div>
            {board && (
              <div className="picks">
                {["현재 1.08 mm", "접촉선 고정", "위만 후퇴", "양쪽 후퇴"].map((label, i) => (
                  <button
                    key={i}
                    aria-pressed={setting.rim === i}
                    onClick={() => {
                      pick(i + 5);
                      update({ rim: i, expanded: 0, clear: false, rays: false, isolate: false, focus: true });
                      api.current?.look(2);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {metal && (
              <>
                <div className="picks">
                  <button aria-pressed={setting.fusion < 0} onClick={() => update({ fusion: -1 })}>
                    평형 방울
                  </button>
                  <button
                    aria-pressed={setting.fusion >= 0}
                    onClick={() => update({ fusion: 0, focus: true })}
                  >
                    두 방울 합류
                  </button>
                </div>
                {setting.fusion >= 0 && (
                  <>
                    <div className={s.panes}>
                      <label>
                        합류 단계{" "}
                        <output>
                          {setting.fusion + 1} / {fusion.frames.length}
                        </output>
                        <input
                          aria-label="3D 합류 단계"
                          type="range"
                          min={0}
                          max={fusion.frames.length - 1}
                          value={setting.fusion}
                          onChange={(e) => update({ fusion: +e.target.value })}
                        />
                      </label>
                    </div>
                    <p className="hint">
                      중앙의 연결 폭 {fusion.frames[setting.fusion].neck.toFixed(2)} mm · 높이{" "}
                      {fusion.frames[setting.fusion].height.toFixed(2)} mm. 합류의 계산 순서입니다. GLB는 평형
                      방울 한 개의 형상을 담고 있습니다.
                    </p>
                  </>
                )}
              </>
            )}
            {bridge && (
              <div className="picks">
                <button aria-pressed={setting.gap !== 9} onClick={() => update({ gap: 3, expanded: 0 })}>
                  위아래 접촉 · 3 mm
                </button>
                <button aria-pressed={setting.gap === 9} onClick={() => update({ gap: 9, expanded: 0 })}>
                  아래만 · 9 mm
                </button>
              </div>
            )}
            {patch && (
              <>
                <div className="picks">
                  {([20, 40] as const).map((p) => (
                    <button
                      key={p}
                      aria-pressed={setting.torr === p}
                      onClick={() => update({ torr: p, expanded: 0, side: "top" })}
                    >
                      {p} Torr
                    </button>
                  ))}
                  <button
                    aria-pressed={setting.side === "off"}
                    onClick={() => update({ side: setting.side === "off" ? "top" : "off", expanded: 0 })}
                  >
                    발광 숨기기
                  </button>
                </div>
                <div className="picks" role="group" aria-label="자국을 벗어난 거리">
                  {patchLight
                    .filter((r) => r.p === setting.torr)
                    .map((r) => (
                      <button
                        key={r.id}
                        aria-pressed={setting.x === r.x}
                        onClick={() => update({ x: r.x, expanded: 0 })}
                      >
                        {r.x} mm
                      </button>
                    ))}
                </div>
              </>
            )}
            {flare && (
              <div className="picks">
                <button aria-pressed={!setting.far} onClick={() => update({ far: false })}>
                  0.05 mm
                </button>
                <button aria-pressed={setting.far} onClick={() => update({ far: true })}>
                  1.60 mm
                </button>
                {(["top", "under", "off"] as const).map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={setting.side === v}
                    onClick={() => update({ side: v, expanded: 0 })}
                  >
                    {["앞면에서 출발", "뒷면에서 출발", "발광 숨기기"][i]}
                  </button>
                ))}
              </div>
            )}
            <div className={s.panes}>
              <label>
                층 분리 <output>{setting.expanded}%</output>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={setting.expanded}
                  onChange={(e) => {play(false);if(loupe && !setting.expanded)api.current?.look(3);update({ expanded: +e.target.value, ...(vane||loupe?{clear:false,focus:false,isolate:false}:{}) })}}
                />
              </label>
              {passenger && <label>통과 시간 <output>{(passenger.t/1000).toFixed(3)} s</output>
                <input type="range" aria-label="통과 시간" min={0} max={stopAt} step="any" value={setting.x} onChange={e=>{play(false);update({x:+e.target.value});}}/></label>}
              {release && <label>분리 경과 시간 <output>{release.t.toFixed(4)} s</output>
                <input type="range" aria-label="분리 경과 시간" min={0} max={Math.ceil(releaseEnd)} step={0.1} value={setting.x} onChange={e=>{play(false);update({x:Math.min(releaseEnd,+e.target.value)})}}/></label>}
              {wheel && <label>궤도 시간 <output>{(two?setting.x/10:7.5+setting.x/20).toFixed(2)} s</output><input type="range" aria-label="궤도 시간" min={0} max={two?3000:146} step={1} value={Math.floor(setting.x)} onChange={(e)=>{play(false);update({x:+e.target.value})}}/></label>}
              {vane && !quiet && <label>셔터 위치 <output>{setting.x.toFixed(1)} mm</output>
                <input type="range" aria-label="셔터 위치" min={0} max={30} step={.5} value={setting.x} onChange={e=>update({x:+e.target.value,isolate:false})}/></label>}
              {through && (<label>방울 중심 높이 <output>{setting.x.toFixed(3)} mm</output>
              <input type="range" aria-label="방울 중심 높이" min={2.5} max={6.5} step={.125} value={setting.x} onChange={e=>update({x:+e.target.value})}/></label>)}
              {bounce && (
                <>
                  <label>
                    중심 높이 <output>{setting.x.toFixed(1)} mm</output>
                    <input
                      type="range"
                      min={1.3}
                      max={35.7}
                      step={0.1}
                      value={setting.x}
                      aria-label="관 안의 방울 높이"
                      onChange={(e) =>
                        update({
                          x: +e.target.value,
                          isolate: annular ? false : setting.isolate,
                          clear: +e.target.value > 3 && +e.target.value < 25,
                        })
                      }
                    />
                  </label>
                  <label>
                    세로 반지름 <output>{(setting.stretch ?? 1).toFixed(2)}배</output>
                    <input
                      type="range"
                      min={0.75}
                      max={1.25}
                      step={0.05}
                      value={setting.stretch ?? 1}
                      aria-label="관 안의 방울 세로 배율"
                      onChange={(e) =>
                        update({ stretch: +e.target.value, isolate: annular ? false : setting.isolate })
                      }
                    />
                  </label>
                </>
              )}
              {split && (
                <label>
                  방울 이동 <output>{setting.x} mm</output>
                  <input
                    type="range"
                    min={0}
                    max={14}
                    step={0.5}
                    value={setting.x}
                    aria-label="두 방울의 이동 거리"
                    onChange={(e) => update({ x: +e.target.value })}
                  />
                </label>
              )}
              {bridge && (
                <label>
                  방울 중심 <output>{setting.x} mm</output>
                  <input
                    aria-label="조립 모형 방울 중심"
                    type="range"
                    min={-12}
                    max={12}
                    step={0.2}
                    value={setting.x}
                    onChange={(e) => update({ x: +e.target.value })}
                  />
                </label>
              )}
              {rings && (
                <label>
                  유리 사이 <output>{(setting.gap ?? 3).toFixed(2)} mm</output>
                  <input
                    aria-label="고리 전극 유리 간격"
                    type="range"
                    min={0}
                    max={ringGaps.length - 1}
                    step={1}
                    value={ringGaps.indexOf(setting.gap ?? 3)}
                    onChange={(e) => update({ gap: ringGaps[+e.target.value] })}
                  />
                </label>
              )}
              {bridge && setting.gap !== 9 && (
                <label>
                  유리 사이 <output>{setting.gap} mm</output>
                  <input
                    aria-label="조립 모형 유리 간격"
                    type="range"
                    min={2}
                    max={3.6}
                    step={0.1}
                    value={setting.gap ?? 3}
                    onChange={(e) => update({ gap: +e.target.value })}
                  />
                </label>
              )}
              {bubble && (
                <label>
                  기포 높이 <output>{setting.x + 40} mm</output>
                  <input
                    type="range"
                    min={20}
                    max={60}
                    value={setting.x + 40}
                    onChange={(e) => update({ x: +e.target.value - 40 })}
                  />
                </label>
              )}
              {metal && (
                <label>
                  방울 위치 <output>{setting.x} mm</output>
                  <input
                    type="range"
                    min={-22}
                    max={22}
                    step={0.5}
                    value={setting.x}
                    onChange={(e) => update({ x: +e.target.value })}
                  />
                </label>
              )}
            </div>
          </>
        ) : (
          <div className="picks">
            {def.steps.map((v, i) => (
              <button
                key={i}
                onClick={() => {
                  pick(i);
                  if(loupe){play(false);update({x:lensTimes[i],tick:0,focus:i>=4,clear:false,isolate:false,expanded:i===3?100:0,rear:i===1});}
                  else if(turn){play(false);update({x:travel?transitShots[i]:releaseShots[i],tick:0,focus:i!==0,clear:false,isolate:false,expanded:0});}
                  if(quiet) update({expanded:i===2&&kind==="quiet"?100:0,clear:kind==="coin"?i===0:i===1,focus:i===3,isolate:i>=def.shots.length-2,rear:i===def.shots.length-1});
                  else if(vane) update({x: i===2 || i===0 ? 30 : i===3 ? 15 : 0, expanded:i===3?100:0,clear:i===0,focus:i===4,isolate:i>=5,rear:i===6});
                  if(cell) update({x:through && i>=2 ? 2.5+2*(i-2):4.5, expanded:i===1?100:0, clear:false, focus:false,isolate:false});
                  if (annular)
                    update({
                      x: 2,
                      stretch: 1,
                      expanded: i === 2 ? 100 : 0,
                      clear: false,
                      focus: false,
                      isolate: i >= 3,
                      rear: i === 4,
                    });
                  else if (bounce)
                    update({
                      x: sleeve ? (i === 3 ? 14 : i === 4 ? 32 : 2) : i === 5 ? 32 : 2,
                      stretch: !sleeve && i === 4 ? 1.25 : 1,
                      expanded: i === 2 ? 100 : 0,
                      clear: i === 3,
                      focus: sleeve ? i === 0 || i === 3 : [0, 3, 4].includes(i),
                      isolate: false,
                    });
                  if (split)
                    update({
                      x: [0, 6, 10, 14][i - 5] ?? 14,
                      clear: i >= 5,
                      expanded: i === 1 ? 100 : 0,
                      focus: i === 2 || i === 3,
                      isolate: false,
                    });
                  if (board && i >= 5)
                    update({
                      rim: i - 5,
                      expanded: 0,
                      clear: false,
                      rays: false,
                      isolate: false,
                      focus: true,
                    });
                  else if (board && setting.rim !== undefined) update({ rim: undefined, focus: false });
                  if (pulse && i) update({ tick: 5 });
                }}
                aria-pressed={shot === i}
              >
                {v}
              </button>
            ))}
          </div>
        )}
        {pulse && (
          <>
            <PulseStrip
              frame={setting.tick ?? 5}
              locked={!interactive && shot > 0}
              change={(tick) => {
                pick(0);
                update({ tick, expanded: 0, side: "top" });
              }}
            />
            <p className="hint">
              층을 벌리면 광원은 숨습니다. 자유 회전은 광원까지의 선을 따라 더한 값이며, 광선 추적에서는 금속
              표면에 비친 빛과 유리도 계산합니다.
            </p>
          </>
        )}
        {((panel && (interactive || shot === 0)) || (emission && interactive)) && (
          <div className={s.numbers}>
            {Array.from({ length: 10 }, (_, digit) => (
              <button aria-pressed={setting.digit === digit} key={digit} onClick={() => update({ digit })}>
                {digit}
              </button>
            ))}
          </div>
        )}
        {quiet && <p className="hint">{interactive ? "덮개를 걷으면 유리 받침과 전극이 보입니다. 층을 분리해 구리색 간격 고리를 찾거나, 방울 확대를 눌러 금속과 오일의 경계를 보세요." : kind==="coin" ? "R 한 선만 측정합니다. Q를 전기적으로 G에 묶는 연결은 기판 바깥에 있습니다." : "위에서부터 나사, 누름판, 기준 전극, 유리조, 받침과 간격 고리, 기판, 뒷판입니다. 나사산과 전선은 생략했습니다."}</p>}
        {vane && !quiet && <p className="hint">{interactive ? "셔터를 닫으면 판이 전극을 가립니다. 덮개를 올리고 층을 분리해 판이 지나가는 틈을 보세요. 방울 확대는 옆면으로 이동합니다." : "금속판이 유리와 전극 사이를 30 mm 움직입니다. 기판 뒷면은 R 단자가 오른쪽에 오도록 뒤집었습니다. 방울 표면은 중력이 구리색 뚜껑 쪽을 향할 때의 모양입니다."}</p>}
        {cell && <p className="hint">{interactive? through?"높이를 선택하면 방울의 중심이 그 위치로 옮겨집니다. 방울을 확대하거나 층을 분리해 양쪽 구리판을 비교하세요.":"층을 분리하고 밑면으로 돌리면 중심 원판과 양옆의 두 고리를 볼 수 있습니다. 방울은 8시간 뒤의 단면을 돌려 만든 모양입니다.":through?"높이는 아래 유리의 안쪽부터 잽니다. 측정 중 찍고 싶은 세 위치와 구리판 구조를 살펴보세요.":"분해 장면은 바닥에서 올려다본 모습입니다. 구리색 부분이 측정 전극이고 바깥 은색은 기준 전극입니다."}</p>}
        {loupe && <p className="hint">{interactive ?
          "거울 받침으로 책상 위 배치를 바꿔 보세요. 방울 이동을 누르면 유리조를 확대합니다. 자유 회전에서는 안쪽을 보도록 유리를 반투명하게 그립니다. 실제 곡면의 굴절과 반사는 광선 추적 탭에서 봅니다." :
          "조립과 분해, 거울과 편광판을 더한 모습, 렌즈 너머 방울을 차례로 살펴보세요. 거울 받침 장면은 필름의 평균 밝기를 사용합니다."}</p>}
        {passenger && <p className="hint">
          {(passenger.t/1000).toFixed(3)}초 · 위에서 중심까지 {passenger.centre.toFixed(2)} mm · 위쪽 틈 {passenger.upper.toFixed(3)} mm · 아래쪽 틈 {passenger.lower.toFixed(3)} mm.
          {interactive?" 같은 시각에 표면을 바꿔 보세요. 표면 고정에서는 방울을 따라 기름이 옆으로 미끄러지는 운동을 제한합니다.":" 표면이 고정된 조건을 같은 위치의 카메라로 관찰합니다."}
        </p>}
        {release && <p className="hint">
          {release.t.toFixed(4)}초 · 중심 이동 {release.move.toFixed(1)} µm · 최소 틈 {release.gap.toFixed(3)} µm.
          {interactive ? " 방울 떼기를 누르면 5.60초부터 느리게 재생합니다. 층을 분리하면 주변 반사만 남습니다." : " 같은 시각의 단면을 돌려 만든 광선 추적 장면입니다."}
        </p>}
        {settled && !cell && !turn && <p className="hint">{interactive ? "8시간 뒤의 표면입니다. 방울 확대와 윗면을 차례로 누르고 돌려 보세요. 3D에서는 벽과 윗면에서 빛이 반사·굴절되는 경로를 최대 일곱 번 따라갑니다. 층을 분리하면 주변 반사만 남깁니다." : "처음, 1분, 8시간을 같은 옆모습으로 비교하세요. 위로 비치는 상까지 포함해 광선을 추적했습니다. 아래쪽 오일 두께는 본문의 단면에서 확대해 볼 수 있습니다."}</p>}
        {oil && <p className="hint">{interactive ? "24°C, 시작 깊이 +4 mm입니다. 시간을 옮기고, 측면에서 방울이 두 막의 가운데로 다가오는지 살펴보세요." : "출발 후 120초, 4 mm 방울을 굴절률 1.403의 실리콘 오일에 넣고 계산했습니다. 막의 장력은 두 쪽 다 15 N/m입니다."}</p>}
        {two && !oil && <p className="hint">{interactive ? "측면에서 궤도 시간을 0초에서 300초로 옮겨 보세요. 앞쪽으로 4 mm 치우쳐 있던 방울이 중앙으로 돌아옵니다. 뒤쪽 막은 불투명하고 앞쪽 막과 보호판은 투명합니다." : "앞뒤 막의 장력은 15 N/m, 조립 장면은 출발 12초 뒤입니다. 두 막과 투명 외판 사이의 공간은 외부 공기와 통합니다. 분해 장면에서는 두 막을 평평하게 펼쳤습니다."}</p>}
        {wheel && !two && <p className="hint">{interactive ? "궤도 재생은 곡면 저항을 넣은 지름 2 mm 방울의 7.50~14.80초입니다. 방울 따라가기를 켜고 드래그하면 반사광을 가까이서 볼 수 있습니다." : "광선 추적 사진은 벽 저항을 빼고 계산한 10.5초입니다. 기포는 지름 4 mm로 놓았습니다. 분해 장면은 비어 있습니다."}</p>}
        {bounce && (
          <p className="hint">
            {annular && (!interactive || setting.isolate) ? (
              <>
                보드 앞면에는 원판 R과 고리 Q, 바깥 차폐 전극 G가 있습니다. 뒤집어 보면 R 단자가 오른쪽에
                옵니다.
              </>
            ) : interactive ? (
              <>
                안쪽 바닥에서 중심까지 {setting.x.toFixed(1)} mm, 가장 짧은 바닥 틈은{" "}
                {(setting.x - 0.98 * (setting.stretch ?? 1)).toFixed(3)} mm입니다. 부피를 고정하고 모양을
                바꿉니다. 14 mm에서는 방울을 가리는 띠를 자동으로 숨깁니다. 층 분리는 부품을 살피기 위한
                표시입니다.
              </>
            ) : sleeve ? (
              <>
                두 금색 띠를 한 채널로 묶고 유리 바로 아래의 전극을 없앴습니다. 가는 틈의 중심 높이는 14
                mm입니다. 광원은 관 밖에 있습니다.
              </>
            ) : (
              <>
                세 개의 금색 띠가 한 채널입니다. 바닥 전극 장면은 윗부분과 받침을 걷어 냈습니다. 늘어난 방울의
                세로 반지름은 구의 1.25배입니다. 광원은 관 밖에 있습니다.
              </>
            )}{" "}
            <Link href={def.url}>전하 계산과 치수</Link>
          </p>
        )}
        {split && (
          <p className="hint">
            {interactive ? (
              <>
                출발점에서는 두 방울의 가장자리가 맞닿습니다. 현재 틈은{" "}
                {(1.2 * Math.min(1, setting.x / 6)).toFixed(2)} mm입니다. ‘윗면’과 ‘윗판 숨기기’로 금색
                전극에서 벗어나는 과정을 보세요. 층 분리 0%에서 ‘측면’을 누르면 틀과 덮개, 받침이 숨습니다.
                얇은 전극은 겹침 방지를 위해 유리에서 4 µm 띄워 표시합니다.
              </>
            ) : shot >= 5 ? (
              "위쪽 부품을 걷어 낸 같은 배율의 네 장면입니다. 은빛 띠는 외부 광원의 반사입니다."
            ) : (
              "조립체는 앞뒤 압력이 같은 열린 구조입니다. 반사광 장면은 위쪽 받침과 덮개를, 측면은 유리와 전극 밖의 부품을 숨겼습니다."
            )}{" "}
            두 방울에 같은 모양을 유지시킨 채 위치만 옮긴 경로입니다.
          </p>
        )}
        {board && (
          <p className="hint">
            {interactive
              ? setting.rim !== undefined && !setting.isolate
                ? "접촉선의 움직임을 보려면 네 단면을 번갈아 선택하세요. 현재는 1.08 mm, 과거 단면 셋은 모두 1.06 mm입니다. 위만 후퇴한 경우와 양쪽이 후퇴한 경우는 해당 접촉선이 현재까지 45 µm 물러납니다."
                : setting.rays && !setting.isolate
                  ? "아랫유리에서 양쪽을 읽는 빨간 광선과 기준을 보는 청록 광선입니다. 표시 두께를 키웠습니다. 조립한 상태에서만 유리와 방울이 맞닿습니다."
                  : "기판과 간격재, 유리를 벌려 놓았습니다. ‘조립 상태’ 다음 ‘측면’을 누르면 유리 사이 1.08 mm로 들어오는 반사광을 볼 수 있습니다. ‘기준·감지 배선’은 두 전극과 구멍을 통과하는 배선을 남깁니다."
              : shot >= 5
                ? "금속의 오른쪽 끝이 보입니다. 광선 추적과 자유 회전은 같은 부피와 접촉 반지름을 사용합니다."
                : "왼쪽 금색 동심원이 유리 쪽입니다. 뒤집으면 가운데 원판은 R, 얇은 고리는 Q, 두 차폐 전극은 G에 이어집니다. 모형의 간격은 1.08 mm입니다."}
          </p>
        )}
        {rings && (
          <p className="hint">
            {interactive
              ? "간격을 2.00 mm에서부터 늘리면 두 접촉선이 잠시 고정됐다가 서로 다른 시각에 풀립니다. 층 분리는 부품 배치만 보여 줍니다. 윗면에서 고리를 확대하면 전극 사이의 틈이 보입니다."
              : "빛을 반사하는 둥근 전극은 유리의 바깥 면에 있습니다. 옆면 세 장은 같은 조명과 배율에서 간격만 바꿨습니다."}
          </p>
        )}
        {bridge && (
          <p className="hint">
            {interactive
              ? "유리 사이의 거리를 바꾸면 부피와 접촉각을 유지해 새로 계산한 방울로 바뀝니다. 측면과 방울 따라가기에서는 옆 간격재를 숨깁니다. 가림판까지 숨기면 양쪽 끝이 보입니다. 분리도에서는 방울 모양을 고정합니다."
              : "윗유리까지 닿으면 반사광의 가운데에 평평한 원이 생깁니다. 한 면 접촉과 두 면 접촉은 같은 크기의 방울에 같은 조명을 비춘 장면입니다."}
          </p>
        )}
        {pressure && (
          <p className="hint">
            {interactive || shot < 3
              ? "0.50 g 방울을 올린 8 mm 막입니다. 층을 벌리면 유리와 막 사이의 공기 통로 네 곳이 보입니다."
              : "유리판만 남겼습니다. 판 아래 눈금의 간격은 0.10 mm입니다. 굴절 때문에 구멍 입구와 출구가 어긋나 보입니다."}
          </p>
        )}
        {reader && (
          <p className="hint">
            {interactive
              ? `방울 중심은 2 mm 지점입니다. 조립 시 세 구리판은 유리 윗면에서 ${Number((1 + setting.x).toFixed(1))} mm 아래에 있습니다. 틈을 바꾸면 아랫틀의 높이만 바뀝니다.`
              : "층별 구조는 판을 앞쪽으로 옮겨 놓았습니다. 확대 장면에서는 방울 아래 세 판이 보이도록 주위 틀과 덮개를 숨겼습니다."}
          </p>
        )}
        {opposed && (
          <p className="hint">
            {interactive
              ? "위아래에서 같은 패턴을 읽습니다. 조립 상태를 누르면 유리 위 측정 틈이 1 mm로 닫힙니다."
              : "양쪽 패턴은 차폐판을 빼고 위판을 뒤로 옮긴 모습입니다. 배선은 아래쪽 한 장을 확대한 모습입니다."}
          </p>
        )}
        {bubble && (
          <p className="hint">
            {interactive
              ? "기포를 따라가며 높이를 바꿔 보세요. 양옆의 종이를 펼치면 밝기가 다른 띠가 보입니다."
              : "금속 기준은 같은 위치에 놓은 가상의 금속구입니다. 농도 조절과 두 줄은 가림판의 양옆이 밝을 때의 비교입니다."}
          </p>
        )}
        {patch && (
          <p className="hint">
            {interactive && setting.expanded
              ? "부품을 분리하면 계산한 전기장이 성립하지 않아 발광을 숨깁니다."
              : "유리의 네 모서리 표시 안에 −100 pC가 남고, 방울은 +100 pC를 띤 경우입니다. 유리 아래 짧은 눈금은 0.5 mm 간격입니다. 3D 파일은 0 mm의 형상을 담습니다. 빛은 출발 전자 한 개당 네온이 들뜬 위치를 나타냅니다."}
          </p>
        )}
        {flare && (
          <p className="hint">
            {interactive && setting.expanded
              ? "부품을 분리하면 전기장이 달라져 빛을 숨깁니다."
              : "유리에 −100 pC, 금속에 +100 pC가 남았다고 놓고 전자 한 개당 네온이 들뜬 위치를 표시합니다. 앞과 뒤에서 각각 별개로 출발합니다. GLB는 간격 1.60 mm인 조립 형상입니다."}
          </p>
        )}
        {comb && (
          <p className="hint">
            {interactive
              ? setting.expanded || setting.isolate
                ? "전극 두 개의 숫자가 끊기지 않고 이어집니다. 원래 조립 상태로 돌리면 선택한 숫자가 켜집니다."
                : `왼쪽에서 ${setting.digit%5+1}번째 열선 한 쌍과 ${setting.digit < 5 ? "윗줄" : "아랫줄"}을 선택했습니다. 24 V 전원, 전극 표면 차이 3.2 eV, 네온 12 Torr, 방출 1 mA, 표시 시간 45%를 가정한 빛의 분포입니다.`
              : "책상 장면은 외장 예시입니다. 전극 모듈과 분해 장면은 STEP 조립도에서 가져왔습니다."}
          </p>
        )}
        {emission && !comb && (
          <p className="hint">
            {interactive
              ? setting.expanded
                ? "층을 분리하면 전기장이 달라져 발광 분포를 숨깁니다."
                : "네 줄 · 24 V · 네온 12 Torr. 전자 궤적에서 구한 3차원 발광 밀도를 표시합니다. GLB에는 전극 형상을 담았습니다."
              : "숫자 8의 발광 밀도를 사용했습니다. 20 V와 30 V는 네 줄, 다른 장면은 24 V입니다."}
          </p>
        )}
        <p className="hint">
          {interactive
            ? "끌면 회전하고 두 손가락이나 휠로 확대합니다. 층 분리는 조립 관계를 보여 주며, 투명 재료와 액체의 반사는 내부가 보이도록 단순화했습니다."
            : "같은 형상을 광선 추적으로 계산했습니다. 각 장면에 쓴 카메라와 재료 설정은 소스에 있습니다."}
        </p>
      </div>
    </div>
  );
}
