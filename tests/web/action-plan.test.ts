import { describe, expect, it } from "vitest";
import { assess, blank, digits, eyeTest, motionTrace, template } from "../../web/app/action-plan/trials";

describe("가정 시험", () => {
  it("40회 중 숫자는 각 2회, 꺼진 화면은 20회다", () => {
    const deck = eyeTest();
    expect(deck).toHaveLength(40);
    expect(deck.filter((x) => x === blank)).toHaveLength(20);
    for (const digit of digits) expect(deck.filter((x) => x === digit)).toHaveLength(2);
  });
  it("약 20도 아래에서 꺼져 있고, 반전 한 번에 18단계가 순서대로 소진된다", () => {
    expect(motionTrace(19).every((x) => !x.glow && !x.side)).toBe(true);
    const trace = motionTrace(25);
    expect(trace.filter((x) => x.triggered)).toHaveLength(1);
    expect(trace[20].side).toBe(-1);
    expect(trace[20].glow).toBe(0);
    expect(trace[56].mg).toBe(342);
    expect(trace[56].pixels[14]).toBe(9);
    expect(trace.slice(56, 75).map((x) => x.glow)).toEqual(Array.from({ length: 19 }, (_, i) => 18 - i));
  });
});

function strikeTable(second: number) {
  return template("strike")
    .split("\r\n")
    .map((line, i) => {
      if (!i) return line;
      const [tube, digit, repeat] = line.split("\t");
      const value = tube === "R1-3" && digit === "8" ? 160 : tube === "R2-2" && digit === "5" ? second : 100;
      return [tube, digit, repeat, "OK", +repeat === 20 ? 500 : +repeat === 19 ? value : 99].join("\t");
    });
}
function flashTable() {
  return template("flash")
    .split("\r\n")
    .map((line, i) => {
      if (!i) return line;
      const [id, repeat] = line.split("\t");
      return line + (+repeat <= (id.startsWith("Cu") ? 16 : 1) ? "1" : "0");
    })
    .join("\n");
}

function report(kind: "strike" | "flash", text: string) {
  const result = assess(kind, text);
  if (typeof result === "string") throw new Error(result);
  return result;
}

describe("전문 시험표", () => {
  it("관 6개와 숫자 10개를 한 회차에 한 번씩 모두 비교한다", () => {
    const rows = strikeTable(136).slice(1);
    expect(rows).toHaveLength(1200);
    for (let i = 0; i < 20; i++) {
      const group = rows.slice(i * 60, i * 60 + 60).map((row) => row.split("\t"));
      expect(new Set(group.map(([t, d]) => t + "-" + d)).size).toBe(60);
      expect(group.every((r) => +r[2] === i + 1)).toBe(true);
    }
  });
  it("각 20회 중 19번째 최악값을 채택하며 15%와 120 V 경계를 분리한다", () => {
    const { summary: result, stats } = report("strike", "\uFEFF" + strikeTable(136).join("\r\n") + "\r\n");
    expect(stats).toHaveLength(60);
    expect(stats[28].value).toBe(160);
    expect(result).toContain("R1-3 · 숫자 8에서 최악값 160 V");
    expect(result).toContain("R2-2 · 숫자 5에서 최악값 136 V");
    expect(result).toContain("상대 목표 달성 · 120 V 목표 미달");
    expect(report("strike", strikeTable(136.1).join("\n")).summary).toContain("상대 목표 미달");
    expect(report("strike", strikeTable(120).join("\n")).summary).toContain("120 V 목표 달성");
  });
  it("미점화, 오점등, 중단, 누락, 중복, 숫자 오류가 정상 판정으로 이어지지 않는다", () => {
    const rows = strikeTable(120);
    const text = rows.join("\n");
    for (const status of ["MISS", "GHOST"])
      expect(assess("strike", text.replace(/OK\t\d+/, status + "\t"))).toContain("미점화 또는 오점등 1회");
    expect(assess("strike", text.replace("OK", "STOP"))).toContain("시험 중단");
    expect(assess("strike", rows.slice(0, -1).join("\n"))).toContain("빠졌습니다");
    expect(assess("strike", text + "\n" + rows[1])).toContain("중복");
    expect(assess("strike", text.replace(/OK\t\d+/, "OK\t-1"))).toContain("양수 전압");
  });
  it("구리 한 시편의 미달과 대조군 한 시편의 오인 초과를 각각 검출한다", () => {
    const text = flashTable();
    expect(text.split("\n")).toHaveLength(181);
    const { summary, stats } = report("flash", text);
    expect(summary).toContain("횟수 기준을 충족");
    expect(stats).toHaveLength(9);
    expect(stats[2].samples.slice(-5)).toEqual([1, 0, 0, 0, 0]);
    for (const control of ["Empty-1", "Glass-3"])
      expect(report("flash", text.replace(control + "\t2\t0", control + "\t2\t1")).summary).toContain(
        "분리하지 못했습니다",
      );
    expect(report("flash", text.replace("Cu-2\t16\t1", "Cu-2\t16\t0")).summary).toContain(
      "분리하지 못했습니다",
    );
    expect(assess("flash", text.replace("Cu-3\t1\t1", "Cu-3\t1\t2"))).toContain("0 또는 1");
    expect(assess("flash", template("strike"))).toContain("첫 줄");
  });
});
