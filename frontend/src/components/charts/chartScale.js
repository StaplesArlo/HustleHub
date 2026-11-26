// Helpers shared by the two dashboard charts.

// A "nice" step for chart gridlines: 1, 2, 2.5 or 5 times a power of ten, at least `rawStep`.
// 9 340 -> 10 000; 23 000 -> 25 000.
export function niceStep(rawStep) {
  if (!(rawStep > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const multiple = [1, 2, 2.5, 5, 10].find((candidate) => candidate * magnitude >= rawStep);
  return multiple * magnitude;
}

// Gridline values from 0 up to at least `max`, about `count` steps apart: [0, 10000, 20000, ...]
export function niceTicks(max, count = 4) {
  const step = niceStep((max > 0 ? max : 1) / count);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let value = 0; value <= top + step / 2; value += step) ticks.push(value);
  return ticks;
}

// A round number at or above `value`, used as the end of a scale: 413 748 -> 500 000.
export function niceCeiling(value) {
  if (!(value > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const multiple = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((candidate) => candidate * magnitude >= value);
  return multiple * magnitude;
}
