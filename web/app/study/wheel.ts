import cycle from "../gallium/orbit-cycle.json";
import longCycle from "../gallium/orbit-pair-track.json";

import oilCycle from "../gallium/orbit-oil-view.json";

export function trajectory(frame: number, two = false, oil = false) {
  if (two || oil) {
    const track = oil ? oilCycle.cycle : longCycle;
    const t = Math.min(track.length - 1, Math.max(0, frame));
    const i = Math.floor(t),
      f = t - i;
    const row = track[i],
      next = track[i + 1] ?? row;
    return {
      x: row[0] + (next[0] - row[0]) * f,
      y: row[1] + (next[1] - row[1]) * f,
      z: row[2] + (next[2] - row[2]) * f,
    };
  }
  const index = Math.floor(frame) % cycle.length;
  const start = cycle[index],
    end = cycle[(index + 1) % cycle.length];
  const mix = frame - Math.floor(frame);
  return { x: start[0] + (end[0] - start[0]) * mix, y: start[1] + (end[1] - start[1]) * mix, z: 0 };
}

export const partsOffset: Record<string, number> = {
  lip: 58,
  face: 46,
  front: 32,
  bore: 22,
  flex: 6,
  relief: 2,
  rim: 28,
  rear: -16,
  back: -23,
  vent: -34,
  hub: -36,
  shaft: -37,
  motor: -40,
  cap: -40,
  fork: -40,
};
export const pairOffset: Record<string, number> = {
  ...partsOffset,
  lip: 115,
  face: 102,
  front: 90,
  airgap: 74,
  press: 60,
  film: 44,
  rim: 84,
};
