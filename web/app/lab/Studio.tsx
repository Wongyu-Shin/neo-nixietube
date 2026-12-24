"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Nav from "../components/Nav";
import { Icon, Brand, nav, archive } from "./ui";
const directory = [
  ...nav.slice(1),
  ["/gallium/glass","갈륨은 유리에서 덜 대전될까 · 수은 · 갈린스탄 · 접촉 대전량 · 필름 · 마찰전기 · Kapton · FEP · 산화막"],
  ["/gallium/force","갈륨 · 유리에 남은 양전하와 음전하 · 상쇄 · 전기력 · 그림판 · 밀봉창"],
  ["/gallium/shell","은빛 방울 안팎의 힘 · 유리 너머에서 방울의 전하 읽기"],
  ["/gallium/shell/transfer","바깥에서 읽는 원리 · 방울을 움직이면 바깥 전극에 무엇이 남을까"],
  ["/gallium/shell/bound","전극을 바꿀 수 있는 한계 · 전극을 마음대로 그리면 얼마나 나아질까"],
  ["/gallium/shell/pull","당겨 붙는 한계 · 틈이 남았는데도 방울이 당겨 붙는 이유"],
  ["/gallium/shell/search","전극 768가지 · 틈을 지키면서 전극을 가깝게"],
  ["/gallium/shell/cover","평평한 유리로 바꾸기 · 둥근 초박막 유리를 평판으로 바꾼다면"],
  ["/gallium/shell/wall","유리에 남은 전하 · 방울의 전하와 유리의 전하가 다르다면"],
  ["/gallium/shell/sign","옆으로 미는 힘 · 스위치 하나로 힘의 방향을 뒤집을까"],
  ["/gallium/shell/hertz","속도와 전하 누설 · 기다리면 사라지는 전기 스프링"],
  ["/gallium/shell/support","중력과 받침 · 아무것도 없이 방울을 띄울 수 있을까"],
  ["/gallium/shell/gap","틈으로 빛 보내기 · 금속에 가려진 20 µm를 빛으로 읽기"],
  ["/gallium/shell/trace","밝기 여섯 개로 판별 · 방울이 내려온 걸까, 길어진 걸까"],
  ["/gallium/shell/meter","전압에서 거꾸로 · 측정기가 방울에 주는 영향"],
  ["/gallium/shell/leads","전선과 스위치 · 전선 두 가닥에 신호가 가려질까"],
  ["/gallium/shell/card","집에서 해 보는 비교 · 종이로 틈을 키워서 비교하기"],
  ["/gallium/shell/math","계산식과 검산 · 힘과 전하와 빛을 한 모델로 연결하기"],
  ["/gallium/shell/audit","파일과 출처 · 계산을 재현하고 틀린 지점 찾기"],
  ["/gallium/bowl","은빛 갈륨 한 방울 · 만화경과 회전식 조명 3D"],
  ["/gallium/bowl/optics","두 거울의 각도 · 방울의 상과 틈"],
  ["/gallium/bowl/gloss","검은 아크릴 · 전면 거울과 반사 · 편광"],
  ["/gallium/bowl/bench","인쇄용 종이 받침과 검은 점 · 실내 비용"],
  ["/gallium/bowl/photo","사진에서 읽는 각도 · 교점 여섯 개"],
  ["/gallium/bowl/proof","거울 교정 · 사영과 시야의 기하"],
  ["/gallium/bowl/motion","갈린스탄 · 고속 영상 6편과 방울 윤곽"],
  ["/gallium/bowl/turn","갈륨 합금 · 떨어지는 방향과 되돌리는 힘"],
  ["/gallium/bowl/force","접촉선의 마찰 · 남은 변형과 예측"],
  ["/gallium/bowl/drive","회전하는 홈의 두 방울 · 반사와 3D 비교"],
  ["/gallium/bowl/spots","갈륨 방울이 가리는 세 타원 · 조립 오차 지도"],
  ["/gallium/bowl/paper","A4 컬러 인쇄와 원판 판독기 · 기기 안에서 사진 분석"],
  ["/gallium/bowl/switch","마찰전기가 운동에 미친 영향과 외부 저항"],
  ["/gallium/bowl/reader","두 궤적의 차이 · 전기 강성 추정과 CSV"],
  ["/gallium/bowl/audit","만화경 설계 근거 · 문헌과 계산 재현"],
  ["/gallium/cups","갈륨 방울과 유리판 각각의 전하 · 패러데이 컵 두 개 · 왕복 3D"],
  ["/gallium/cups/return","왕복 전하 판독기 · 전압 CSV 두 파일 · 막대와 홀더"],
  ["/gallium/cups/field","감지관 전기장 지도 · 가중 전위 · 움직이는 실리카"],
  ["/gallium/cups/limits","유리판에서 오염 전하를 구분하는 한계 · 상한 하한"],
  ["/gallium/cups/guard","열린 감지관의 오차 증명 · 베셀 함수 · 왕복 오차 예산"],
  ["/gallium/cups/circuit","금속과 유리 전압 계측 · 60 Hz 120 Hz 제거 · 잡음과 시각 오차"],
  ["/gallium/cups/build","전하 측정기 벨트·공진·부품비·실험 순서"],
  ["/gallium/cups/audit","감지관과 방울의 근거 자료와 재계산 · STEP"],
  ["/gallium/peel","EGaIn 갈륨 합금 · 유리에서 떨어지는 은빛 방울 · 산화막 박리 영상과 3D"],
  ["/gallium/peel/edge","마찰전기 · 금속과 유리의 분리 속도 · 접촉선과 표식 추적"],
  ["/gallium/peel/skin","방울이 끊어질 때 막의 면적 · 타원 단면과 숨은 깊이"],
  ["/gallium/peel/mechanics","산화막의 굽힘 · 영–라플라스 · 접촉각 35도와 40도"],
  ["/gallium/peel/panel","동심원 전극 · 11,168개 전극 배치와 정지 시점 · 정전 유도"],
  ["/gallium/peel/read","유리와 갈륨 · 마찰전기 전하 판독 CSV · 선형계획 · 소실 시간"],
  ["/gallium/peel/test","분리 시험 · 비용 · 증폭기 · 시험 순서표"],
  ["/gallium/peel/audit","갈륨 합금 박리 실험 · 논문 영상 6편 · 3차원 편심과 재현"],
  ["/gallium/stagger","갈륨과 유리의 마찰전기 · 엇갈린 전극 두 개 · 움직이는 방울 3D · 동시 판독"],
  ["/gallium/stagger/design","두 관의 전극 설계 · 117가지 배치 · 치수와 장력 · STEP"],
  ["/gallium/stagger/proof","전하 두 부호가 함께 남는 조건 · 전기장 에너지 상한"],
  ["/gallium/stagger/calibrate","감도 교정 · 금속 모형 · 상호 정전용량"],
  ["/gallium/stagger/decode","전압 CSV에서 두 신호 읽기 · 표본 간격과 오차 · ngspice"],
  ["/gallium/stagger/blind","유리의 전하 상쇄 · 놓치는 무늬 · 한 부호의 상한"],
  ["/gallium/stagger/audit","두 전극 격자 검산 · 대조 실험 · 재계산"],
  ["/gallium/core","갈륨 · 유리관 속 전극 · 마찰전기 · 금속 방울과 3D 전극 · STEP"],
  ["/gallium/core/clip","갈륨 · 유리관 시연 · 산화막과 실제 이동거리 · 원본 동영상"],
  ["/gallium/core/window","속 전극 모양 · 황동관 · 가리기 · 가운데 전극의 길이"],
  ["/gallium/core/field","전위와 전기장 · 3차원 격자 단면과 가중 전위"],
  ["/gallium/core/polarity","두 부호의 판정 · 양전하와 음전하 상쇄"],
  ["/gallium/core/meter","모의 계기 · 원시 전압 CSV · 전하량 추정 · 대조 실험"],
  ["/gallium/core/work","중력과 전기장 에너지 · 밀도 상한 · 정수 검산"],
  ["/gallium/core/fixture","속 전극의 조립 · 황동선 장력 · 지지대 · 국내 조달"],
  ["/gallium/core/audit","격자 검산 · 감도 오차와 밀도 복원"],
  ["/gallium/core/circuit","전하 증폭기 · 1 GΩ · LMC662 · ADS1115 · ngspice"],
  ["/gallium/rail","두 가닥 위 갈륨 합금 · 조명 · 은빛 방울 · 조립도 · STEP · GLB"],
  ["/gallium/rail/shape","표면장력 · 두 유리관과 접촉하는 폭 · 영 라플라스"],
  ["/gallium/rail/load","지지력 · 관 사이로 빠지는 방울 · 안정성 · 간격"],
  ["/gallium/rail/slide","갈륨과 유리 · 마찰전기 · AF · 대전 밀도 · 접촉각 · 에너지"],
  ["/gallium/rail/color","반사광 · 방울의 위치와 세 가지 색 · 칸막이"],
  ["/gallium/rail/shade","차광판 · 두 틈 · 직사광 · 유리관 눈부심 · 조립 공차"],
  ["/gallium/rail/water","PTFE 물방울 실험 · 인쇄 도안 · 사진 자 · 예산 · 부피"],
  ["/gallium/tilt","갈륨과 유리 · 전하의 부호를 빛으로 읽기 · 액정 · 전반사"],
  ["/gallium/tilt/field","전극과 액정 · E7 · 이온 이동 · 전기장 · 차폐 · 휨 분극"],
  ["/gallium/tilt/reflection","반사각 두 개 · 전반사 · 광선 · 회절 · 결합파 · 편광"],
  ["/gallium/tilt/read","유리의 전하 복원 · 밝기 CSV · 위상과 주기"],
  ["/gallium/tilt/skin","갈륨 잔막의 가짜 신호 · 박막 간섭 · 막 두께 판독"],
  ["/gallium/tilt/calibration","전압 교정판 · 빗살 전극 · 신호 잡음과 촬영 횟수"],
  ["/gallium/tilt/bench","액정 측정대 · 프리즘 · 카메라 초점 · 전하 지도 · 3D 조립도와 견적"],
  ["/gallium/force/head","유리 밖 전기력 검출기 · 연속막 · 3D 조립도 · STEP · 교정판"],
  ["/gallium/force/travel","막 뒤 공기와 통기구 · 두 거리 이동 · 전하 수명 · 기다리는 시간"],
  ["/gallium/force/window","밀봉 유리창 · 압력 보상 · 온도 · 정렬 오차 · 가장자리 증명"],
  ["/gallium/force/gauge","정전용량 24비트 기록 · AD7747 · 초기 전기력 · 배경과 잡음 · CSV"],
  ["/gallium/force/meter","저울로 두 거리의 힘 비교 · 측정 CSV · 오차 · 공기 저항 · 시정수"],
  ["/gallium/force/proof","전하 부호 · 한 부호의 한계 증명 · 점전하 · 푸리에 변환 · 원판 가장자리"],
  ["/gallium/memory","갈륨 방울 · 유리의 전하 · 숨은 전하 · 오일과 유리 · 완화 시간"],
  ["/gallium/pass","양끝 전극 · 방울 통과 · 33개 시각 · 속도 보정 · 전하 CSV"],
  ["/gallium/vane","움직이는 판 · 정전기 셔터 · 기판 · 바깥 전하 · 안팎 구별 · NXL-03"],
  ["/gallium/relax","갈륨 방울 · 마찰전기 · 표면 누설 · 고정식 · 24개 시각 · NXL-04 · 시간비"],
  ["/gallium/current","전하 증폭기 · 26분 · 전류 · 전압 · 누설 · 원시 CSV · ngspice"],
  ["/gallium/loupe","한 방울을 크게 보는 조명 · 확대경 · 은빛 액체금속 · 착석 · 시야 · 굴절 · 렌즈"],
  ["/gallium/loupe/desk","A4 배치 · 국내 가격 · 편광 · 브루스터각 · 거울 · 초점거리 · 휴대전화 사진 비교"],
  ["/gallium/loupe/seal","오일의 열팽창 · 산소 투과 · 밀봉 · 막 · 통로 · 기포 · 접합 · 입체 단면 · STEP"],
  ["/viewer?model=loupe","렌즈로 보는 회전식 조명 · 반사 거울 · 은빛 방울 · GLB"],
  ["/gallium/transit","세로로 떨어지는 은빛 방울 · 유량 · 스토크스 · 표면 고정 · 표면 자유 · 3D · 오일"],
  ["/gallium/transit/measure","영상에서 방울 읽기 · 세 눈금 · 굴절 · 3 mm · 6 mm · 7 mm · 시간 비율 · CSV · A4"],
  ["/viewer?model=transit","위에서 아래로 내려오는 합금과 오일 · 3D 관찰실 · GLB"],
  ["/gallium/oxygen","기포가 없어도 남는 산소 · 용존 산소 · 유막의 산소 확산 · 산화막 · 전하와 공급량"],
  ["/gallium/turn","은빛 방울을 뒤집으면 · 8시간 정지 · 분리 시각 · 0.1 mm · 유막 · 3D 영상"],
  ["/gallium/attraction","유리 고리의 마찰전기 · 인력 · 전기장 · 전하 밀도 · 중성 금속 · 오일막"],
  ["/viewer?model=turn","유리 천장에서 물러나는 방울 · 오일 · 분리 · 3D 관찰실 · GLB"],
  ["/gallium/halo","유리 아래 검은 고리 · 접촉 면적 · 오일 · 갈륨 · 프리즘 · 광량 · 전하 상한 계산기"],
  ["/gallium/park","정지 후 8시간 · 유리와 갈륨 방울 · 얇은 오일막 · 윤활 · 배유 · 접촉 · 마찰전기"],
  ["/viewer?model=memory","유리 아래 전극 세 개 · 3D 관찰실 · GLB"],
  ["/viewer?model=through","방울과 두 전극 · 위치 이동 · 3D 관찰실 · GLB"],
  ["/viewer?model=vane","전기장 차폐판 · 셔터 이동 · 3D 관찰실 · GLB"],
  ["/viewer?model=quiet","고정식 판독기 두 선 · NXL-03 · 3D 관찰실 · GLB"],
  ["/viewer?model=coin","고정식 판독기 한 선 · NXL-04 · 3D 관찰실 · GLB"],
  ["/viewer?model=settled","유리 위에 멈춘 방울 · 평판 시험 · 유리조 · 3D 관찰실 · GLB"],
  ["/gallium/season","4 mm 방울과 온도 · 실리콘 오일 · 18~30°C · 장식 조명 · 액체금속 · 3D · 동영상"],
  ["/gallium/orbit","은빛 방울의 궤도 · 회전 수조 · 침강 · 제어 · 글리세롤 · 방울 추적"],
  ["/gallium/center","두 막의 복원 흐름 · 수압 · 열팽창 · 원통 · 기포 · 깊이"],
  ["/gallium/track","영상에서 속도 재기 · 기포 · 휴대폰 · 눈금 · CSV · 굴절 · 카메라"],
  ["/viewer?model=oildrum","실리콘 오일의 4 mm 은빛 합금 · 원통 · 궤도 · 3D 관찰실 · GLB"],
  ["/gallium/bounce","방울이 유리에 튄 뒤 · 갈륨 · 산화막 · 반발 · 전하 · 물층 · 유도 전극"],
  ["/gallium/sleeve","방전과 전하 측정 · 옆면 띠 · 센서 배치와 검출 경계 · 창 · 전극"],
  ["/gallium/lift","네온과 유리 사이의 전자 충돌 지도 · 세대 · 전하 자국 · 양이온 · 전자 방출"],
  ["/gallium/annular","같은 값을 내는 다른 전하 분포 · 동심원 · 기판 · NXL-02 · 고리 판별"],
  ["/gallium/catch","낙하 중과 반발 후 전압을 전하로 · 전류 적분 · CSV · 판독 오차"],
  ["/viewer?model=bounce","유리관과 옆면 전극 · 방울 높이 · 3D 관찰실 · GLB"],
  ["/gallium/split","외부 전극으로 액체금속 두 방울의 전하 나누기 · 5 V · 518 V · 정전유도 · 전위차 · 분리"],
  ["/viewer?model=split","전극 네 장과 두 방울 · 분리 · 갈륨 · 3D 관찰실 · GLB"],
  ["/gallium/posts","갈륨 · 유리판을 받치는 위치 · 조립 틈 · 금속과 받침 · 휨"],
  ["/gallium/twins","갈륨 방울 두 개와 네온 · 전자 귀환 · 방전 · 충전율 · 이차전자"],
  ["/gallium/ammeter","방울이 끊어지는 시각 · 측정 회로 · 증폭기 · SPICE · 누설 반례"],
  ["/gallium/loop","전하량 CSV 판독기 · ABBA · 극성 반전 · 교정 · 적분 · 50 mV"],
  ["/gallium#evidence","갈륨 · 갈린스탄 · 액체 금속 · 유리의 마찰전기 · 논문 대조"],
  ["/gallium#diagnosis","갈륨이 빛나지 않을 때 · 증상으로 다음 시험 찾기"],
  ["/gallium/oxide","산화막과 부착 자국 · EGaIn · S5 · 산소 이력 · 사진 세 장 · 수분"],
  ["/gallium/bridge","두 유리 사이의 금속 방울 · 접촉 면적 · 틈 · 압력"],
  ["/gallium/facing","위아래 전하의 부호 · 양면 전위 · 점화와 압력"],
  ["/gallium/liner","얇은 안판과 칸막이 · 양쪽 기체와 증폭"],
  ["/gallium/flex","안판의 휨 · 기압차와 표면장력 · 굽힘"],
  ["/gallium/streak","남은 금속막의 전기적 연결 · 전도성 띠 · 저항"],
  ["/gallium/pulse","한 면의 섬광 · 320 µs · 공간전하 · 입자 충돌과 소멸"],
  ["/gallium/relay","양면의 섬광 · 두 유리의 전하 이동 · 800회 재검산"],
  ["/gallium/induction","밖에서 읽는 전하와 섬광 · 미우라 · 동시 측정 · 전하 증폭기"],
  ["/gallium/flash","눈에 도착하는 광자 · 시감도 · 시야 · 파장 분포와 반사"],
  ["/gallium/uv","진공 자외선과 형광 · 네온 · 공명선 · 74 nm · 재흡수"],
  ["/gallium/guide","집광판과 통로 · 도광판 · 녹색 변환층 · 전반사"],
  ["/gallium#wetting","산화막 · 미끄럼 · 접촉각 · 표면장력 · 젖음"],
  ["/gallium#texture","FEP · PTFE · 접촉 면적 · 갈륨 이동 경로"],
  ["/gallium#wake","기압계 발광 · 잔류막 · 유리와 금속의 전하 밀도 · 네온"],
  ["/gallium/avalanche","마찰전기 · 네온 · 전자 충돌 · 양이온 귀환 · 부호 · 섬광"],
  ["/gallium/reader","세 판의 신호 · 구리판 · 전하 역산 · 정렬 · 초기 전하 · 위치 보정 · 검산"],
  ["/gallium/patch","짧은 전하 자국 · 이동 거리 · 2 mm · 20 Torr · 속도 · 분리 · 전기장 에너지"],
  ["/gallium/back","유리 뒤 간격 · 받침 · 빈틈 · 감압 진공 방호 · 100 pC"],
  ["/planar/comb","24 V 네온 표시판 · 두 행 다섯 열 · 열음극 · 숫자판 두 장 · 자리 선택"],
  ["/planar/comb/field","전자 수송 · 가림판 · 공간전하 · 일함수 · 표시 전압 · 공차"],
  ["/planar/comb/drive","열선과 회로 · 텅스텐 · 스프링 · 방출 · 예열 · 기생 용량 · ngspice"],
  ["/planar/comb/clock","잔열과 전환 · 6과 7 · 펄스 폭 · 25 kHz · 저항과 시간"],
  ["/planar/comb/optics","방의 밝기 · 대비와 색 필터 · 네온 스펙트럼 · 차광 · 판독"],
  ["/planar/comb/bench","두 행 열선 판독 시험 · A4 · 견적 · ITO 유리 · 접합 · CAD · CSV"],
  ["/planar/electrons","열전자 · 24 V 저전압 닉시관 · 실제 숫자 형상 · 광량 · 스펙트럼"],
  ["/prism/bubble","공기 방울 · 기포 · 은빛 거울 · PET · 글리세린 · 조명"],
  ["/action-plan#budget","금액 · 원화 · 주문 · 배송비 · 5만 원 · 통합 예산"],
  ["/action-plan#flow","A4 · 첫 실험 · 기포 · 관찰 기록 · 원본 CSV"],
  ["/action-plan#metal","기관 · 갈륨 합금 · 유리 표면 · 의뢰 순서"],
  ["/gallium#fusion","금속 방울 합류 · 3차원 유체 · 표면 에너지"],
  ["/gallium/optics","실제 접촉 면적 · 전반사 · 편광 · 포로 프리즘 · 반사광 원본 분석"],
  ["/gallium/slide","흐르는 갈륨 · 수평 이동 · 가장자리 전류 · 저항 띠 · 누설"],
  ["/gallium/rings","갈륨 합금 · 두 면에서 전하 읽기 · 고리 · 유리판 · 동심원 전극 · 유도 전하 · 보정 · 고정 · CSV · DXF"],
  ["/gallium/edge","유리 안에서 방울의 경계 보기 · 갈륨 · 마찰전기 · 전반사 · 편광 · 같은 신호 · 과거 기록 · 응력 · 오차"],
  ["/gallium/ratio","무신호와 대전량 상한 · 갈륨 · 정전용량 · 접촉선 · 교류 · 전극 · 진폭 · 누설 · 0 · 기판 · 마찰전기"],
  ["/gallium/focus","가로 방향 초점과 전하 판정 · 적색 LED · 검출기 · 20° · 편광 · 광량 · 속도 · 기록 입력"],
  ["/gallium/board","유리 밖 감지 기판 · 갈륨 · 마찰전기 · PCB · Gerber · A1 A2 · 위치 기록 · 오차 하한 · 도면 · 비용"],
  ["/viewer?model=board","기판 뒷면 · 고리 · 구리 배선 · 3D 관찰실 · GLB"],
  ["/gallium/voltage","작은 전하가 숨어 있어도 네온이 빛날까 · 전위차 · 에너지 · 모서리 · 지도 · 상한 · 이온화 · 들뜸"],
  ["/gallium/rim","접촉선이 가리는 전하 · 고리 위치 · 감도 · 유전율 · 거듭제곱 · 세 물질"],
  ["/gallium/balance","여섯 전극의 반례 · 기준 원판 · 오차 · 전위 편차 · 전압을 거는 영향"],
  ["/gallium/release","분리 직후 · 0.1 ms · 무신호 · 미검출 · 접촉선 · 형성량 · 소실 시간 · 속도"],
  ["/viewer?model=rings","갈륨 합금 방울 · 원판과 고리 · 3D 관찰실 · GLB"],
  ["/gallium/timing","첫 측정 · 시간 평균 · 초기 전하 · 미검출 · 시정수 · 상한과 하한"],
  ["/gallium/decay","누설 · 습도 · 유리 면저항 · 분리 속도 · 시간별 전위 분석기"],
  ["/planar/fixture","STEP · 처짐 · 망 가공과 고정구 · 조립 순서 · 평탄도"],
  ["/gallium/layer","금속 · 유리 · 국소 전하 · 형광층 · 황화아연 · 마찰 전계발광 · FEP"],
  ["/gallium/pressure","갈륨 방울의 무게 · 유리 · 공기층 · 마찰전기 · FEP · 막 두께 · 분리 에너지"],
  ["/gallium/pressure#hole","구멍 지름과 통로 · 막이 유리에 닿는 시간"],
  ["/gallium/sign","대전 부호 · 질소 · 산소 · 산화막 · 양면 전극 · 쌍극자 · 순전하"],
  ["/gallium/sign#bounds","두 부호 · 전하 하한 · 좌우 상쇄 · 양면 CSV 분석"],
  ["/gallium/measure","유도 전하 · 센서 보정 · 방울 대전량 분석 · CSV"],
  ["/prism/lens","저가 물방울 렌즈 · 프리즘 한 개 · A4 광학 시험"],
  ["/prism","프리즘 · 무수은 조명 · 글리세린 · 전반사 · 한국 가정"],
  ["/planar/bench","실물 크기 · P10 판독 시험 · 오독 · 눈금"],
  ["/planar#gain","닉시관 저전압 · 네온과 제논 · 2차 방출 계수 · 전자 증폭"],
  ["/planar#carrier","P10 · 전극 절단 · 금속판 · 절단선 · DXF"],
  ["/planar#screen","평면 전극 · 양극 · 그릴 · 시야각"],
  ["/action-plan#start","첫 실험 · 원화 예산 · 인쇄 도안 · 가정용"],
  ["/nixie","적층형 저전압 닉시관 · 이전 전극"],
  ["/barometric","구리 입자 · 기압계 발광 비교 연구"],
  ["/discharge#bound", "타운젠드 이온화 · 24 V · 120 V · 기체 증폭"],
  ["/discharge#surface", "음극 재료 · 2차 전자 방출"],
  ["/discharge#wiring", "공간전하 · 배선과 시동"],
  ["/discharge#starter", "보조 방전 · 시동 전극"],
  ["/viewer?model=gallium","갈륨 합금 방울 · 자유 회전 · 3D · GLB"],
  ["/viewer?model=flare","기체 들뜸 · 앞면과 뒷면 · 유리 받침 · 3D · GLB"],
  ["/viewer?model=p10","평면 닉시관 · 숫자 선택 · 3D · GLB"],
  ["/viewer?model=emitter","24 V · 3차원 들뜸 · 3D · GLB"],
  ["/viewer?model=baro", "유리 셀 · 구리 입자 · 3D 관찰실 · GLB"],
  ["/viewer?model=nixie", "닉시관 · 자유 회전 · Cycles · GLB"],
  ["/action-plan#film", "판독 시험 · 40회 · 인쇄 필름"],
  ["/action-plan#motion", "기울기 · 잔광 · 동작 시험"],
  ["/action-plan#strike", "점화 시험 · 1,200회 · 판정기"],
  ["/action-plan#flash", "섬광 시험 · 180회 · 대조군"],
  ["/barometric#relay", "섬광 감지 · 광학 분리"],
  ["/barometric#pulse", "점화와 소호 · 계측기 부하"],
  ["/nixie#coupon", "S0 · S1 · 시동 빗살 · 엇갈린 탭 · 간격 오차"],
  ["/nixie#r1", "전극 도면 · STEP · 핀 배치 · STL · 리드선"],
  ["/nixie#r4", "R4 · R4C · 3D · 망 가림 · 굴절 · 스넬 법칙 · 통합 전극"],
  ["/nixie#r3", "숫자 도안 · R3 필름 · 시인성"],
  ["/lab#photo", "영상 분석기 · 표본 · 밝기"],
  ["/nixie#screen", "다중 양극 · 가림 · 점화 전압"],
  ["/barometric#energy", "탈진기 · 시계 · 중력 · 광속 · 위치 에너지"],
  ["/barometric#charge", "마찰전기 · 전하 예산 · 기생 정전용량"],
  ["/barometric#copper", "구리 입자 · 기압계 발광 · Barometric light"],
  ["/review#data", "파셴 곡선 · MAPE · 아르곤 · 실측 대조"],
  ["/review#timeline", "프로젝트 이력 · CAD · 하네스"],
  ["/review#optics", "광선 추적 · Blender · 렌더링"],
  ["/lab#cost", "한국 가정 · 예산 · 부품 비용 · BOM"],
  ["/lab#bench", "micro:bit · 펌웨어 · 종이 도면"],
  ["/lab#log", "기록지 · CSV 내보내기 · 판정"],
  ["/library#references", "학술 문헌 · 논문"],
  ["/library#makers", "영상 · 제작자 · YouTube"],
  ["/library#files", "연구 소스 · ZIP · 도면 다운로드"],
  ...archive,
];
export default function Studio({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, "") || "/";
  const root="/"+path.split("/")[1];
  const active=({"/nixie":"/planar","/barometric":"/gallium","/prism":"/gallium"} as Record<string,string>)[root]??(root==="/planar"||root==="/gallium"?root:path);
  const old = !nav.some(([url]) => url === active);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLDialogElement>(null);
  const open = () => {
    setQuery("");
    setMenu(false);
    search.current?.showModal();
  };
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
      if (e.key === "Escape") setMenu(false);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const matches = directory.filter((entry) =>
    entry.join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div id="top">
      <header className="mast">
        <div className="limit">
          <Brand />
          <nav className={menu ? "opened" : ""} aria-label="연구 메뉴">
            {nav.map(([url, label]) => (
              <Link
                key={url}
                href={url}
                aria-current={path===url?"page":active===url?"location":undefined}
                onClick={() => setMenu(false)}
              >
                {label}
              </Link>
            ))}
          </nav>
          <button className="find" onClick={open} aria-label="문서 검색">
            <Icon name="search" size={20} />
            <span>검색</span>
            <kbd>⌘ K</kbd>
          </button>
          <button aria-expanded={menu} aria-label="메뉴" className="menu" onClick={() => setMenu(!menu)}>
            <Icon name={menu ? "close" : "menu"} size={24} />
          </button>
        </div>
      </header>
      <dialog
        ref={search}
        className="searchBox"
        aria-label="연구 문서 검색"
        onClick={(e) => {
          if (e.target === search.current) search.current?.close();
        }}
      >
        <div>
          <div className="query">
            <Icon name="search" />
            <input
              placeholder="제목, 주제, 자료 검색"
              aria-label="검색어"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") search.current?.querySelector("a")?.click();
              }}
            />
            <button aria-label="닫기" onClick={() => search.current?.close()}>
              <Icon name="close" />
            </button>
          </div>
          <div className="results">
            {matches.map(([url, title]) => (
              <Link key={url} href={url} onClick={() => search.current?.close()}>
                {title}
                <Icon name="right" />
              </Link>
            ))}
            {matches.length === 0 && <p>일치하는 문서가 없습니다.</p>}
          </div>
        </div>
      </dialog>
      {old && (
        <>
          <div className="notice">
            2026년 4월 보관본입니다. 가스·진공·점화 공정을 가정에서 따라 하지 마세요.{" "}
            <Link href="/review">설계 검토</Link>와 <Link href="/lab#rules">가정 실험 기준</Link>을
            확인하세요.
          </div>
          <Nav />
        </>
      )}
      <main className={old ? "max-w-4xl mx-auto px-4 py-8" : "research"}>{children}</main>
      <footer className="end">
        <div className="limit">
          <Brand />
          <span>SEOUL · KR &nbsp; / &nbsp; 2026.12</span>
          <Link href="/library">출처 및 자료실 ↗</Link>
        </div>
      </footer>
    </div>
  );
}
