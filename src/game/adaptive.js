// The scout: a short memory of how you have coped with each delivery, and what the bowler does about it.
// It only changes how often each type is chosen. Pace, bounce, the bat and the scoring are untouched, and the choice
// is made before release from balls already finished.
import { TYPES } from './difficulty.js';
import { ADAPT as A } from '../config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PITCHED_UP = ['full', 'fulltoss', 'swing'], SHORTER = ['good', 'short', 'bouncer'], PACE_OFF = ['slower', 'spin', 'cutter'], QUICK = ['fast', 'skid', 'yorker'];
export const blankScout = () => ({ v: 1, types: {}, early: 0, late: 0, swings: 0 });

// Was the bat through too soon or not there yet? Read from the collision, or from the bat as the ball went past.
export function timing(done) {
  // A touch after the ball has gone by is late.
  const past = done.passed, a = past ? past.a : done.contact?.batA; if (a === undefined) return null;
  if (done.top < A.swing) return null; // a bat held still, wherever it is, is not a mistimed shot
  return past && done.contact ? 'late' : a > A.offAngle ? 'early' : a < -A.offAngle ? 'late' : 'ok';
}

export class Scout {
  constructor(mem = blankScout()) { this.mem = mem; }
  // One finished ball. Out is a clear failure, a dot off the bat a small one, a safe leave none at all.
  learn(ball, done) {
    const m = this.mem, t = (m.types[ball.type] ||= { n: 0, bad: 0, big: 0 }), f = A.memory;
    t.n = t.n * f + 1; t.bad = t.bad * f + (ball.out ? 1 : ball.struck && !ball.runs ? 0.25 : 0); t.big = t.big * f + (ball.runs >= 4 ? 1 : 0);
    const when = timing(done);
    if (when) { const bad = ball.out || !ball.runs; m.swings = m.swings * A.timingMemory + 1; m.early = m.early * A.timingMemory + (bad && when === 'early' ? 1 : 0); m.late = m.late * A.timingMemory + (bad && when === 'late' ? 1 : 0); }
  }
  // How often you fail against a type, pulled towards your overall rate until there is enough to go on.
  read() {
    const T = this.mem.types; let n = 0, bad = 0; for (const k in T) { n += T[k].n; bad += T[k].bad; }
    const mean = Math.max(A.par, (bad + A.par * 6) / (n + 6)), out = {};
    for (const k in T) { const t = T[k]; out[k] = { n: t.n, rate: (t.bad + mean * A.prior) / (t.n + A.prior) / mean }; }
    let un = 0, ub = 0; for (const k of PITCHED_UP) if (T[k]) { un += T[k].n; ub += T[k].big; }
    const s = this.mem.swings;
    return { seen: n, types: out, hitsFull: un >= 4 && ub / un > A.hitsFull, early: s >= 5 && this.mem.early / s > A.offShare, late: s >= 5 && this.mem.late / s > A.offShare };
  }
  // Adjust the difficulty table's weights. Every type keeps a floor and a ceiling.
  adjust(w) {
    const r = this.read(), o = {}; let sum = 0, was = 0;
    if (r.seen < A.minBalls) return w;
    for (const k in w) {
      let m = r.types[k] ? clamp(r.types[k].rate, A.least, A.most) : 1;
      if (r.hitsFull) m *= PITCHED_UP.includes(k) ? 0.6 : SHORTER.includes(k) ? 1.3 : 1;
      if (r.early && PACE_OFF.includes(k)) m *= 1.5; if (r.late && QUICK.includes(k)) m *= 1.4;
      o[k] = w[k] * m; sum += o[k]; was += w[k];
    }
    for (const k in o) o[k] = Math.min(o[k], sum * A.maxShare) * was / sum; // same total as before, so only the mix moves
    return o;
  }
  // The same reading in words, for the player.
  notes() {
    const r = this.read(); if (r.seen < A.minBalls) return [];
    const worst = Object.entries(r.types).filter(([, t]) => t.n >= 2.5 && t.rate > 1.25).sort((a, b) => b[1].rate - a[1].rate).slice(0, 2).map(([k]) => ({ spin: 'spin', swing: 'swing', short: 'short balls', fast: 'fast balls', full: 'full balls', good: 'good length balls', fulltoss: 'full tosses' })[k] || TYPES[k].name.toLowerCase() + 's');
    const o = []; if (worst.length) o.push(`More ${worst.join(' and ')}: they trouble you most.`);
    if (r.hitsFull) o.push('Fewer full balls: you keep hitting them to the boundary.');
    if (r.early) o.push('More changes of pace: you often swing too early.'); else if (r.late) o.push('More quick balls: you often swing too late.');
    return o.slice(0, 2);
  }
}
