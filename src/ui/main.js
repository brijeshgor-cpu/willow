// Ties the pieces together: one fixed-step simulation, one render loop, one set of screens.
import { FixedStep } from '../loop.js';
import { Innings } from '../game/innings.js';
import { MODES, CHASES, dayKey, dayPitch } from '../game/modes.js';
import { TYPES } from '../game/difficulty.js';
import { target } from '../game/target.js';
import { AWARDS, blank, record, strikeRate, endlessKey } from '../game/stats.js';
import { DEFAULTS, load, save } from '../game/save.js';
import { Scout, blankScout } from '../game/adaptive.js';
import { hashSeed } from '../rng.js';
import { PHYSICS, RULES, BOWLING, FIELD, PITCHES, PLAY_PITCHES } from '../config.js';
import { preview } from '../game/bowling.js';
import { World } from '../physics/world.js';
import { View, blend } from './view.js';
import { Input } from './input.js';
import { Sound, buzz } from './audio.js';
import { Moments, gate } from './moments.js';
import { screens } from './screens.js';

const $ = id => document.getElementById(id), root = document.documentElement;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const app = {
  set: load('settings', { ...DEFAULTS, control: fine ? 'swipe' : 'joystick' }), stats: load('stats', blank()),
  nets: load('nets', { type: 'good', speed: 65, slow: false, repeat: false, path: true, info: true, pitch: 'standard' }),
  scout: new Scout(load('scout', blankScout())), state: 'menu', inn: null, mode: MODES.endless,
};
const view = new View($('field')), input = new Input($('field'), view, app.set), sound = new Sound(app.set);
const fx = view.fx = new Moments(view);
const idle = new World(PHYSICS, { field: FIELD }); // the batter behind the menus
let prev = null, cur = idle.frame(), rec = [], replay = null, shotFrames = null, bestShot = null, path = null, callTimer = 0, animT = 0;
app.save = () => { save('settings', app.set); save('nets', app.nets); };
app.saveStats = () => { save('stats', app.stats); save('scout', app.scout.mem); };
app.endless = () => app.start(MODES.endless, { pitch: app.set.pitch, adaptive: app.set.adaptive });
app.forget = () => { app.stats = blank(); app.scout.mem = blankScout(); app.saveStats(); };

// ---- simulation
const loop = new FixedStep(1 / PHYSICS.hz, () => {
  prev = cur;
  if (app.state === 'play') {
    const inn = app.inn; if (inn.over) return;
    if (inn.phase === 'ready') input.relax(1 / PHYSICS.hz);
    input.tick(1 / PHYSICS.hz); const [x, y] = input.read(); inn.setStick(x, y); inn.step(); cur = inn.world.frame();
    if (inn.phase !== 'ready') { rec.push(cur); if (rec.length > RULES.replaySeconds * PHYSICS.hz) rec.shift(); }
  } else { const t = (animT += 1 / PHYSICS.hz); idle.setStick(-0.09 + 0.07 * Math.sin(t * 2.1), 0.03 * Math.sin(t * 4.2)); idle.step(); cur = idle.frame(); }
});

function events(e) {
  const inn = app.inn;
  if (e.type === 'release') { rec = []; call(''); $('hint').hidden = true; }
  if (e.type === 'ready') cue();
  if (e.type === 'bounce') { sound.bounce(e.speed); fx.dust(e.x, e.speed, view.pitch); }
  if (e.type === 'bat') { sound.bat(e.contact); fx.hit(e.contact, performance.now()); if (e.contact.jn > 0.4) buzz(app.set, Math.round(6 + Math.min(14, e.contact.jn * 5))); }
  if (e.type === 'wicketHit' && e.speed > 0.6) sound.wicket(e.speed);
  if (e.type === 'milestone') app.pendingMilestone = e.value;
  if (e.type === 'ball') ballDone(e);
  if (e.type === 'over') finish(inn);
}
function ballDone({ ball, done, innings }) {
  const T = ball.runs === 6 ? 'SIX' : ball.runs === 4 ? 'FOUR' : ball.runs === 1 ? '1 RUN' : ball.how === 'bowled' ? 'BOWLED' : ball.out ? 'OUT' : 'DOT BALL';
  let sub = ball.how === 'caught' ? 'Hit into an out zone' : '';
  const m = app.pendingMilestone; app.pendingMilestone = 0;
  if (m) { sub = m === 50 ? 'HALF-CENTURY' : m === 100 ? 'CENTURY' : `${m} UP`; sound.milestone(); fx.milestone(); }
  const old = app.bestAtStart; if (!innings.rules.nets && old && !app.beaten && innings.runs > old) { app.beaten = true; sub = sub || 'NEW PERSONAL BEST'; }
  call(T, sub, ball.out, ball.runs);
  if (!innings.rules.nets) { if (ball.runs >= 4) sound.cheer(ball.runs, gate(innings.runs)); else if (ball.out) sound.groan(gate(innings.runs)); }
  if (ball.runs) fx.score(ball.runs, done.zone, innings.world.frame().ball, performance.now());
  if (done.struck && done.zone) view.flash = { zone: done.zone, t: performance.now() };
  if (ball.out) { sound.out(); buzz(app.set, [18, 50, 30]); shotFrames = rec.slice(); shotFrames.live = 1; } else sound.runs(ball.runs);
  if (ball.runs >= 4 && done.contact && (!bestShot || ball.runs * 100 + done.contact.jn > bestShot.v)) bestShot = { v: ball.runs * 100 + done.contact.jn, frames: rec.slice() };
  hud(done);
}
// What the bat actually did, read off the collision record. Never used for scoring.
function describe(c) {
  if (!c) return 'No contact';
  const where = c.part === 'handle' ? 'Off the handle' : c.square < 0.55 ? 'Glanced' : c.middle > 0.72 ? 'Middled' : c.s > PHYSICS.bat.sweetSpot ? 'Off the toe' : 'High on the blade';
  return `${where}, ${Math.round(Math.hypot(...c.outV) / BOWLING.mphToSim)} mph off the bat`;
}
function hud(done) {
  const inn = app.inn, R = inn.rules, b = inn.log.at(-1); $('runs').textContent = inn.runs; $('balls').textContent = R.balls ? `${inn.balls}/${R.balls}` : inn.balls;
  $('best').textContent = R.nets ? 'Nets' : Math.max(app.bestAtStart || 0, inn.runs);
  const g = inn.result ? null : target(inn, app.bestAtStart), full = R.nets ? 0 : gate(inn.runs); $('goal').textContent = g?.text || ''; $('goal').classList.toggle('near', !!g?.near);
  fx.want = full; sound.murmur(full, g?.near ? 1 : 0);
  $('lastball').textContent = b ? `${b.mph} mph, ${TYPES[b.type].name.toLowerCase()}` : ''; $('lasthit').textContent = b ? (done ? describe(done.contact) + '. ' : '') + `Strike rate ${Math.round(strikeRate(inn.runs, inn.balls))}` : '';
}
function call(t, sub = '', bad, runs) { const el = $('call'); clearTimeout(callTimer); if (!t) return el.classList.remove('on'); el.classList.toggle('big', runs === 6); el.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; el.append(s); } el.classList.add('on'); callTimer = setTimeout(() => el.classList.remove('on'), bad ? 1300 : 700); }
function cue() { const inn = app.inn; path = inn.rules.nets && app.nets.path ? preview(inn.P, inn.delivery, true).path : null; }
function hint() {
  if (app.set.learnt || app.inn.rules.nets) return; const h = $('hint'), j = app.set.control === 'joystick';
  h.textContent = app.set.lefty ? `${j ? 'Push the stick' : 'Drag'} right to lift the bat, sweep left to swing. Hold still to block.` : `${j ? 'Push the stick' : fine ? 'Move the mouse' : 'Drag'} left to lift the bat, sweep right to swing. Hold still to block.`; h.hidden = false;
}

// ---- flow
// A phone held upright: play sideways from the first innings on, and stay that way so menus do not flip about.
const upright = () => app.set.sideways && innerHeight > innerWidth && innerWidth < 600 && matchMedia('(pointer: coarse)').matches;
app.start = (mode, extra = {}) => {
  sound.wake(); if (upright() && !app.side) { app.side = true; resize(); app.state = 'menu'; return app.show('turn', () => app.start(mode, extra)); } app.mode = mode; app.extra = extra; const day = dayKey(), R = { ...mode, ...extra };
  if (R.id === 'endless') { if (R.pitch === 'random' || !PITCHES[R.pitch]) R.pitch = R.pitch === 'random' ? PLAY_PITCHES[Math.floor(Math.random() * PLAY_PITCHES.length)] : 'standard'; R.key = endlessKey(R.adaptive, R.pitch); }
  if (R.daily) R.pitch = dayPitch(day);
  const seed = R.daily ? hashSeed('willow-daily-' + day) : (Math.random() * 2 ** 32) >>> 0;
  if (R.nets) { const n = app.nets; Object.assign(R, { types: n.type === 'any' ? null : [n.type], mph: n.type === 'any' ? undefined : n.speed, repeat: n.repeat, pitch: n.pitch, level: 60 }); }
  app.inn = new Innings(R, seed, { onEvent: events, scout: app.scout }); app.day = day; app.key = R.key || R.chase || R.id; app.bestAtStart = app.stats.best[app.key] || 0; app.beaten = false; app.pendingMilestone = 0;
  bestShot = null; shotFrames = null; replay = null; rec = []; prev = null; cur = app.inn.world.frame(); input.reset(); hide(); app.state = 'play'; $('hud').hidden = false; call(''); fx.reset(); view.pitch = R.pitch || 'standard'; hud(); cue(); hint(); resize();
  if (view.pitch !== 'standard' && !R.nets && $('hint').hidden) call(`${PITCHES[view.pitch].name} pitch`, PITCHES[view.pitch].note);
};
app.again = () => app.start(app.mode, app.extra);
function finish(inn) {
  app.result = record(app.stats, inn, app.day); app.saveStats(); if (inn.balls >= 6) { app.set.learnt = true; app.save(); }
  sound.murmur(0); input.reset(); app.hasShot = !!bestShot; app.hasOut = !!shotFrames; app.state = 'over'; if (app.set.replay === 'auto' && shotFrames) app.replay('out'); else app.show('over');
}
app.pause = () => { if (app.state !== 'play') return; sound.murmur(0); app.state = 'paused'; input.reset(); app.show('pause'); };
app.resume = () => { hide(); app.state = 'play'; hud(app.inn.world.done); $('hud').hidden = false; last = 0; };
app.look = () => { view.pitch = PITCHES[app.set.pitch] ? app.set.pitch : 'standard'; resize(); };
app.menu = () => { app.inn = null; sound.murmur(0); fx.reset(); fx.want = 0.4; replay = null; path = null; app.state = 'menu'; $('hud').hidden = true; $('hint').hidden = true; app.show('menu'); app.look(); };
app.replay = which => { const f = which === 'out' ? shotFrames : bestShot?.frames; if (!f?.length) return; replay = { f, t: 0 }; hide(); $('skip').hidden = false; view.trail.length = 0; };
const endReplay = () => { replay = null; $('skip').hidden = true; app.show('over'); };
$('skip').onclick = endReplay; $('pause').onclick = () => app.pause();
app.show = (name, arg) => { const p = $('panel'); app.screen = name; p.className = ['over', 'menu', 'setup'].includes(name) ? name : ''; p.hidden = false; $('hud').hidden = true; screens[name](p, app, arg); p.scrollTop = 0; };
const hide = () => { $('panel').hidden = true; if (app.inn) $('hud').hidden = false; };
app.applySettings = () => { const s = app.set, m = s.theme !== 'auto' ? s.theme : root.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'); root.dataset.mode = m; document.querySelector('meta[name=theme-color]').content = m === 'light' ? '#E4ECE8' : '#101B20'; view.mode = m; view.lefty = s.lefty; document.body.classList.toggle('flipped', s.lefty); app.save(); resize(); };
app.netsChanged = () => { app.save(); if (app.inn?.rules.nets) app.netsDirty = true; };

// ---- drawing
let last = 0;
function overlay(c) { // nets only: what the collision did, drawn at the contact point
  const inn = app.inn; if (!inn?.rules.nets || !app.nets.info || inn.phase !== 'after' || !inn.world.done?.contact) return; const k = inn.world.done.contact;
  const ray = (v, s, col) => { c.strokeStyle = col; c.lineWidth = 0.025; c.lineCap = 'round'; c.beginPath(); c.moveTo(k.x, k.y); c.lineTo(k.x + v[0] * s, k.y + v[1] * s); c.stroke(); };
  ray([-k.inV[0], -k.inV[1]], 0.06, '#8FC7D6'); ray(k.outV, 0.06, '#EAC781'); ray([k.nx, k.ny], 0.35, '#F4F5F6');
}
function frame(now) {
  requestAnimationFrame(frame); const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
  if (replay) {
    replay.t += dt * 0.3 * PHYSICS.hz; const i = Math.floor(replay.t); if (i >= replay.f.length - 1) return endReplay();
    return view.draw(blend(replay.f[i], replay.f[i + 1], replay.t - i), { dt: dt * 0.3, now });
  }
  if (app.state !== 'paused') loop.advance(dt, app.state === 'play' && app.inn.rules.nets && app.nets.slow ? 0.35 : app.state === 'play' ? fx.rate(app.inn, now) : 1);
  const play = app.state === 'play', inn = app.inn, ready = play && inn.phase === 'ready', q = ready ? Math.max(0, Math.min(1, inn.timer / 0.6)) : 0;
  view.draw(blend(prev, cur, app.state === 'paused' ? 1 : loop.alpha()), { dt, now, stick: play ? input.drawn() : null, keepBall: play && inn.phase === 'after' && inn.world.done?.result === 'dot', cue: q, cueY: inn?.delivery.y, path: ready ? path : null, over: overlay });
}
function resize() {
  const probe = resize.p ||= (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; root.append(d); return d; })(), p = getComputedStyle(probe);
  const dev = { t: parseFloat(p.paddingTop) || 0, r: parseFloat(p.paddingRight) || 0, b: parseFloat(p.paddingBottom) || 0, l: parseFloat(p.paddingLeft) || 0 };
  const side = !!app.side && upright(), vw = innerWidth, w = side ? innerHeight : vw, h = side ? vw : innerHeight, tall = h > w;
  const safe = side ? { t: dev.r, r: dev.b, b: dev.l, l: dev.t } : dev; // turned a quarter clockwise, the phone's top is our left
  input.map = side ? e => ({ x: e.clientY, y: vw - e.clientX }) : e => ({ x: e.clientX, y: e.clientY });
  root.classList.toggle('side', side); root.classList.toggle('tall', tall); root.classList.toggle('short', h <= 420); root.classList.toggle('narrow', !tall && w <= 700);
  root.style.setProperty('--lw', w + 'px'); root.style.setProperty('--lh', h + 'px'); for (const k in safe) root.style.setProperty('--' + k, safe[k] + 'px');
  view.hero = app.state === 'menu'; view.layout(w, h, safe); input.layout(w, h, safe);
  const st = root.style, xs = [view.sx(FIELD.left), view.sx(FIELD.right)].sort((a, b) => a - b), pad = tall ? 10 : 14; // score sits inside the zones
  st.setProperty('--hx', xs[0] + pad + 'px'); st.setProperty('--hr', w - xs[1] + pad + 'px'); st.setProperty('--hy', (tall ? view.ground + 0.62 * view.s + 14 : view.sy(FIELD.top) + 9) + 'px'); st.setProperty('--ly', (tall ? view.ground + 0.62 * view.s + 74 : view.ground + 0.27 * view.s) + 'px'); st.setProperty('--pt', Math.min(h * 0.5, view.ground + 0.62 * view.s) + 'px');
  document.getElementById('hud').classList.toggle('flip', app.set.lefty);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));
document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { app.pause(); sound.sleep(); } else if (sound.ac) sound.wake(); });
addEventListener('pagehide', () => app.pause()); addEventListener('blur', () => app.pause());
addEventListener('pointerdown', () => sound.wake(), true);
addEventListener('keydown', e => {
  const t = e.target.tagName; if (e.key === 'Escape') return replay ? endReplay() : app.state === 'play' ? app.pause() : app.state === 'paused' ? app.resume() : app.state === 'over' || app.screen !== 'menu' ? app.menu() : 0;
  if ((e.key === ' ' || e.key === 'Enter') && t !== 'BUTTON' && t !== 'SELECT' && t !== 'INPUT') { e.preventDefault(); if (replay) endReplay(); else if (app.state === 'over') app.again(); else if (app.state === 'paused') app.resume(); else if (app.state === 'menu' && app.screen === 'menu') app.endless(); }
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => app.applySettings());
new MutationObserver(() => app.applySettings()).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
app.CHASES = CHASES; app.AWARDS = AWARDS; app.input = input; app.enable = v => { input.enabled = v; }; input.enabled = true;
app.applySettings(); app.menu(); document.fonts?.ready.then(() => view.paint()); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('debug')) window.WILLOW = { app, view, input };
if ('serviceWorker' in navigator && self === top) {
  const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && app.state === 'menu') location.reload(); }); // a new version arrived
}
