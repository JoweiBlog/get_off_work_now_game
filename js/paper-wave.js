export const paperShapes = [
  { name: '散纸', layers: 1, curl: 0, peaks: 1, torn: 0, sparks: 0 },
  { name: '卷翼', layers: 1, curl: 1, peaks: 1, torn: 0, sparks: 2 },
  { name: '纸脊', layers: 1, curl: 1, peaks: 1, torn: 0, sparks: 4 },
  { name: '叠浪', layers: 2, curl: 1, peaks: 1, torn: 1, sparks: 5 },
  { name: '双涡', layers: 2, curl: 2, peaks: 1, torn: 1, sparks: 6 },
  { name: '三锋', layers: 2, curl: 2, peaks: 3, torn: 1, sparks: 8 },
  { name: '裂冠', layers: 2, curl: 2, peaks: 3, torn: 2, sparks: 10 },
  { name: '交浪', layers: 3, curl: 2, peaks: 3, torn: 2, sparks: 11 },
  { name: '裂翼', layers: 3, curl: 3, peaks: 3, torn: 3, sparks: 13 },
  { name: '纸暴', layers: 4, curl: 3, peaks: 3, torn: 3, sparks: 16 },
];

const laneCount = 15;

export function paperReach(reach, side) {
  return reach * (1 - 0.44 * Math.pow(Math.abs(side), 1.24));
}

export function makePaperWave(options) {
  const { reach, spread, angle } = options;
  const lanes = Array.from({ length: laneCount }, (_, i) => {
    const side = i * 2 / (laneCount - 1) - 1;
    const direction = angle + side * spread;
    return {
      side, reach: paperReach(reach, side), angle: direction,
      dx: Math.cos(direction), dy: Math.sin(direction), distance: 0, stopped: false,
    };
  });
  return { ...options, age: -options.delay, lanes, hits: new Set(), marks: [] };
}

export function paperContact(wave, target, previous, current, radius) {
  const x = target.x - wave.x;
  const y = target.y - wave.y;
  const distance = Math.hypot(x, y);
  const angle = Math.atan2(y, x) - wave.angle;
  const difference = Math.atan2(Math.sin(angle), Math.cos(angle));
  const allowance = Math.asin(Math.min(0.65, radius / Math.max(1, distance)));
  if (Math.abs(difference) > wave.spread + allowance) return null;
  const side = Math.max(-1, Math.min(1, difference / wave.spread));
  const reach = paperReach(wave.reach, side);
  if (distance + radius < reach * previous || distance - radius > reach * current) return null;
  return { side, angle: wave.angle + difference };
}
