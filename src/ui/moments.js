// Everything that celebrates a shot: crowd, dust, sparks, slow motion and the camera kick.
// It only watches. The simulation takes exactly the same steps whether this runs or not.
import { FIELD as F, ZONES } from '../config.js';
import { World } from '../physics/world.js';
import { RNG } from '../rng.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const SEATS = (() => { // fixed places along the boundary, clear of the sight screen so the ball is never hidden there
  const r = new RNG(77), o = []; for (let row = 1; row >= 0; row--) for (let x = F.left + 0.1; x < F.right - 0.05; x += 0.135) if (x < 3.05 || x > 4.3) o.push({ x: x + r.range(-0.03, 0.03), row, rank: r.next(), c: Math.floor(r.next() * 4), p: r.next() * 6.3, h: r.range(0.9, 1.12) }); return o;
})();
const COATS = { dark: ['#3E5A63', '#5A6B66', '#6E6A5C', '#4B5673'], light: ['#7D98A0', '#96A79C', '#ABA38D', '#8590AE'] };

// How full the ground is, 0 to 1: a few regulars at the start, packed by a century.
export const gate = runs => Math.min(1, 0.12 + 0.88 * Math.sqrt(Math.max(0, runs) / 100));

// Run a struck ball on with the same physics to see where it is going, assuming the bat does not touch it again.
export function foresee(w) {
  const g = new World(w.P, { field: F, zones: ZONES, noBat: true }); g.release(w.ball); Object.assign(g.ball, w.ball); g.struckAt = 0;
  while (!g.done && g.time < 2) g.step(); return { type: g.done?.zone?.type || null, at: w.time + g.time };
}

export class Moments {
  constructor(view) { this.view = view; this.reset(); }
  reset() { this.bits = []; this.joy = 0; this.full = 0; this.want = 0; this.kick = null; this.hold = 0; this.seen = 0; this.fate = null; this.kind = ''; }
  // Share of normal speed to run at. Slows only once a six is certain and the ball is well clear of the bat.
  rate(inn, now) {
    if (calm.matches) return 1; if (now < this.hold) return 0.35;
    const w = inn.world, b = w.ball; if (inn.phase !== 'live' || !b?.struck) { this.seen = 0; this.fate = null; return 1; }
    if (w.contacts.length !== this.seen) { if (Math.hypot(b.x - w.bat.x, b.y - w.bat.y) < 1.1) return 1; this.seen = w.contacts.length; this.fate = foresee(w); }
    const left = this.fate?.type === 'six' ? this.fate.at - w.time : 9; return left < 0.2 ? 0.3 : left < 0.26 ? 0.6 : 1;
  }
  hit(c, now) { if (c.middle > 0.72 && c.jn > 1.6) this.kick = { t: now, v: Math.min(1, c.jn / 4) }; }
  dust(x, speed, pitch) {
    if (calm.matches || pitch === 'damp' || x > F.right) return; const n = pitch === 'dry' ? 12 : pitch === 'worn' ? 8 : 4, col = pitch === 'green' ? '#9DB07A' : pitch === 'dry' ? '#D9AE78' : '#D8C7A2';
    for (let i = 0; i < n; i++) this.bits.push({ x, y: 0.02, vx: (Math.random() - 0.6) * 1.6, vy: Math.random() * (0.5 + speed * 0.09), g: 3, t: 0, life: 0.25 + Math.random() * 0.3, r: 0.014 + Math.random() * 0.02, col, soft: 1 });
  }
  score(runs, zone, ball, now) {
    this.joy = Math.max(this.joy, runs === 6 ? 1 : runs === 4 ? 0.65 : runs ? 0.15 : 0); if (runs < 4 || !ball) return;
    if (runs === 6) { this.hold = now + 260; this.kick = { t: now, v: 1.3 }; } if (calm.matches) return;
    const dx = zone.edge === 'left' ? 1 : zone.edge === 'right' ? -1 : 0, dy = zone.edge === 'top' ? -1 : 0, cols = runs === 6 ? ['#D8453B', '#EAC781', '#F4F5F6'] : ['#E88A35', '#EAC781'];
    for (let i = 0; i < (runs === 6 ? 46 : 22); i++) this.bits.push({ x: ball[0], y: ball[1], vx: dx * Math.random() * 4 + (Math.random() - 0.5) * 4, vy: dy * Math.random() * 3 + (Math.random() - 0.35) * 4, g: 6, t: 0, life: 0.5 + Math.random() * 0.6, r: 0.018 + Math.random() * 0.03, col: cols[i % cols.length], w: Math.random() * 6 });
  }
  milestone() { this.joy = 1.6; }
  // behind the batter and the ball
  crowd(c, dt, now) {
    this.full += (this.want - this.full) * Math.min(1, dt * 1.6); this.joy *= Math.exp(-dt * 0.9); if (this.full < 0.01) return;
    const cols = COATS[this.view.mode] || COATS.dark, y = s => 0.63 + s.row * 0.1 + (calm.matches ? 0 : Math.abs(Math.sin(now / 95 + s.p)) * 0.085 * Math.min(1, this.joy) * (0.5 + 0.5 * s.h)), on = SEATS.filter(s => s.rank < this.full);
    for (let k = 0; k < 4; k++) { c.fillStyle = cols[k]; c.beginPath(); for (const s of on) if (s.c === k) c.rect(s.x - 0.042, y(s), 0.084, 0.1 * s.h); c.fill(); }
    if (this.joy > 0.3 && !calm.matches) { c.lineWidth = 0.02; c.lineCap = 'round'; for (let k = 0; k < 4; k++) { c.strokeStyle = cols[k]; c.beginPath(); for (const s of on) if (s.c === k && s.p > 2) { const h = y(s) + 0.09 * s.h; c.moveTo(s.x - 0.04, h); c.lineTo(s.x - 0.07, h + 0.1); c.moveTo(s.x + 0.04, h); c.lineTo(s.x + 0.07, h + 0.1); } c.stroke(); } }
    [['#9A7558', 0], ['#6E4D38', 1]].forEach(([col, k]) => { c.fillStyle = col; c.beginPath(); for (const s of on) if (s.c % 2 === k) { const h = y(s) + 0.13 * s.h; c.moveTo(s.x + 0.03, h); c.arc(s.x, h, 0.03, 0, 7); } c.fill(); });
  }
  sparks(c, dt) {
    if (!this.bits.length) return; this.bits = this.bits.filter(b => (b.t += dt) < b.life);
    for (const b of this.bits) { b.vy -= b.g * dt; b.x += b.vx * dt; b.y = Math.max(0.01, b.y + b.vy * dt); c.globalAlpha = (1 - b.t / b.life) * (b.soft ? 0.55 : 1); c.fillStyle = b.col; if (b.soft) { c.beginPath(); c.arc(b.x, b.y, b.r * (1 + b.t * 3), 0, 7); c.fill(); } else { c.save(); c.translate(b.x, b.y); c.rotate(b.w + b.t * 9); c.fillRect(-b.r, -b.r / 2, b.r * 2, b.r); c.restore(); } }
    c.globalAlpha = 1;
  }
  // A small push of the picture. Zooming in first keeps the edges covered.
  camera(now) {
    const k = this.kick, el = this.view.cv; if (!k) return; const t = (now - k.t) / 260;
    if (t >= 1 || calm.matches) { this.kick = null; el.style.transform = ''; return; }
    const a = k.v * (1 - t) ** 2; el.style.transform = `translate(${(Math.sin(t * 34) * 3 * a).toFixed(2)}px,${(Math.cos(t * 27) * 2.4 * a).toFixed(2)}px) scale(${(1 + 0.016 * a).toFixed(4)})`;
  }
}
