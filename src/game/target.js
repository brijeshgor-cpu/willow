// The next thing worth chasing, worked out from the score alone. Words only: it never affects a ball.
const STEPS = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500];

// near: one good hit away
export function target(inn, best = 0) {
  const R = inn.rules, r = inn.runs, left = R.balls ? R.balls - inn.balls : Infinity;
  if (R.nets) return null;
  if (R.survive) return { text: `Survive ${R.survive - inn.balls}`, near: R.survive - inn.balls <= 2 };
  if (R.target) { const n = Math.max(0, R.target - r); return { text: `Need ${n}${R.balls ? ` from ${left}` : ''}`, near: n > 0 && n <= 6 }; }
  const reach = n => n <= left * 6; // six balls: say nothing about a score that can no longer be made
  if (best && r <= best) { const n = best + 1 - r; return reach(n) ? { text: `${n} to beat your best`, near: n <= 6 } : null; }
  if (R.balls) return best && r > best ? { text: 'New best', near: true } : null;
  const next = STEPS.find(s => s > r); if (!next) return best ? { text: 'New best', near: true } : null;
  return { text: best ? `New best. ${next - r} to reach ${next}` : r ? `${next - r} to reach ${next}` : `Reach ${next}`, near: next - r <= 6 };
}
// After the innings: how close it was.
export function shortfall(runs, best) {
  if (!best || runs > best) return '';
  const n = best - runs; return !n ? `Level with your best of ${best}` : n <= Math.max(6, best * 0.2) ? `Just ${n} short of your best of ${best}` : `Best ${best}`;
}
