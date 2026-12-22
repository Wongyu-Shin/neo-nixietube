// The second plate starts to retreat before the first. Keep the two short steps.
export const ringGaps = Array.from({ length: 25 }, (_, i) => (40 + i) / 20)
  .concat(2.21, 2.22)
  .sort((a, b) => a - b);
