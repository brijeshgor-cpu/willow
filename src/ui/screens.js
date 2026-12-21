// Menus and results. Each screen fills the panel; text that comes from saved data is escaped.
import { MODES, CHASES, dayKey, dayPitch } from '../game/modes.js';
import { TYPES } from '../game/difficulty.js';
import { AWARDS, average, strikeRate, strengths, highScores, endlessKey, endlessName } from '../game/stats.js';
import { shortfall } from '../game/target.js';
import { PITCHES, PLAY_PITCHES, ZONE_TYPES } from '../config.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), fact = (k, v) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
const click = (p, map) => { p.onclick = e => { const b = e.target.closest('[data-a]'); if (b) map[b.dataset.a]?.(b.dataset.v, b); }; };
const head = (t, a = 'back', l = 'Back') => `<div class="head"><h2>${t}</h2><button class="chip" data-a="${a}">${l}</button></div>`;
const names = { ...Object.fromEntries(Object.values(MODES).map(m => [m.id, m.name])), ...Object.fromEntries(CHASES.map(c => [c.id, c.name])) };
const nameOf = k => names[k] || (/^(endless|adaptive)/.test(k) ? endlessName(k) : k), pitchName = k => (k === 'random' ? 'Surprise' : (PITCHES[k] || PITCHES.standard).name) + ' pitch';

// Line icons on a 24 unit grid.
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="2.4" fill="currentColor" stroke="none"/>`;
const ICON = {
  how: icon('<path d="M8.6 9a3.5 3.5 0 1 1 5.2 3.1c-1.2.7-1.8 1.3-1.8 2.6"/><path d="M12 18.6v.1"/>'), stats: icon('<path d="M5 20v-7M12 20V5M19 20v-10"/>'),
  settings: icon('<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.6"/><circle cx="9" cy="17" r="2.6"/>'),
  six: icon([5, 12, 19].map(x => dot(x, 8) + dot(x, 16)).join('')), daily: icon('<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"/>'),
  hundred: icon('<path d="M3.5 8.5 6 7v10"/><rect x="9" y="7" width="5" height="10" rx="2.5"/><rect x="16.5" y="7" width="5" height="10" rx="2.5"/>'),
  chase: icon('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12v.1"/>'), nets: icon('<path d="M4 20V5h16v15M4 10h16M4 15h16M9.3 5v15M14.7 5v15"/>'),
};
const swatch = k => `<i class="soil ${k}" aria-hidden="true"></i>`;

export const screens = {
  menu(p, app) {
    const S = app.stats, bk = endlessKey(app.set.adaptive, app.set.pitch), day = dayKey(), today = S.daily.results[day], won = CHASES.filter(c => S.chases[c.id]?.won).length;
    const top = v => `<button class="round" data-a="go" data-v="${v}" aria-label="${{ how: 'How to play', stats: 'Statistics', settings: 'Settings' }[v]}">${ICON[v]}</button>`, card = (k, name, note) => `<button data-a="play" data-v="${k}">${ICON[k]}<b>${name}</b><small>${esc(note)}</small></button>`;
    p.innerHTML = `<div class="head"><h1>Willow</h1>${top('how')}${top('stats')}${top('settings')}</div>
      <div class="start"><button class="go" data-a="play" data-v="endless"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#14252B"/><path d="M19.5 15.5v17l14-8.5z" fill="#EAC781" stroke="#EAC781" stroke-width="2.5" stroke-linejoin="round"/></svg><span><b>Bat</b><small>${S.best[bk] ? `Your best: ${S.best[bk]}` : 'How long can you last?'}</small></span></button>
      <button class="cond" data-a="go" data-v="setup">${swatch(app.set.pitch)}<span><b>${pitchName(app.set.pitch)}</b><small>Adaptive bowler ${app.set.adaptive ? 'on' : 'off'}</small></span></button></div>
      <div class="cards">${card('six', 'Six balls', S.best.six ? `Best ${S.best.six}` : 'Most runs')}${card('daily', 'Daily', today ? `Today ${today.runs}` : pitchName(dayPitch(day)))}${card('hundred', 'Hundred', S.hundred.balls ? `${S.hundred.balls} balls` : 'Race to it')}${card('chase', 'Chase', `Won ${won}/4`)}${card('nets', 'Nets', 'Practise')}</div>`;
    click(p, { play: k => k === 'endless' ? app.endless() : (k === 'chase' || k === 'nets' ? app.show(k) : app.start(MODES[k])), go: k => app.show(k) });
  },
  setup(p, app) {
    const s = app.set, tile = (k, name, note, v) => `<button data-a="pitch" data-v="${k}" aria-pressed="${s.pitch === k}">${swatch(k)}<b>${name}</b><em>${esc(v ?? '')}</em><small>${note}</small></button>`;
    p.innerHTML = `<div class="head"><h2>Set up</h2><button class="chip" data-a="back">Back</button><button class="chip hot" data-a="play">Bat</button></div>
      <div class="adapt"><span>Adaptive bowler<small class="dim">Learns your weaknesses</small></span><button class="switch" role="switch" aria-label="Adaptive bowler, learns your weaknesses" aria-checked="${s.adaptive}" data-a="adapt"></button></div>
      <div class="tiles" role="group" aria-label="Pitch">${PLAY_PITCHES.map(k => tile(k, PITCHES[k].name, PITCHES[k].note, app.stats.best[endlessKey(s.adaptive, k)])).join('')}${tile('random', 'Surprise me', 'New every innings')}</div>`;
    const redo = () => { app.save(); app.look(); app.show('setup'); }; click(p, { back: app.menu, play: app.endless, adapt: () => { s.adaptive = !s.adaptive; redo(); }, pitch: k => { s.pitch = k; redo(); } });
  },
  turn(p, app, go) {
    p.innerHTML = `<div class="head turn"><svg viewBox="0 0 76 76" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="24" width="60" height="32" rx="6"/><path d="M60 36v8" stroke-width="3"/></svg><div><h2>Turn your phone</h2><p class="dim">Hold it sideways, so this text is the right way up.</p></div></div><button class="go" data-a="go">Ready</button>`;
    click(p, { go });
  },
  chase(p, app) {
    p.innerHTML = head('Pressure chase') + `<div class="list">${CHASES.map(c => { const s = app.stats.chases[c.id]; return `<button data-a="play" data-v="${c.id}"><b>${c.name}</b><small>${c.survive ? 'Runs do not matter. Do not get out.' : `Score ${c.target} from ${c.balls} ${c.balls > 1 ? 'balls' : 'ball'}, one wicket.`}</small><em>${s ? `${s.won}/${s.played}` : ''}</em></button>`; }).join('')}</div><p class="dim">The figure on the right is wins out of attempts.</p>`;
    click(p, { back: app.menu, play: id => { const c = CHASES.find(c => c.id === id); app.start(MODES.chase, { ...c, id: 'chase', chase: c.id }); } });
  },
  nets(p, app) {
    const n = app.nets, sw = (k, l) => `<label class="field"><span>${l}</span><button class="switch" role="switch" aria-label="${l}" aria-checked="${n[k]}" data-a="sw" data-v="${k}"></button></label>`;
    p.innerHTML = head('Training nets') + `<button class="go" data-a="play">Start practice</button>
      <div><label class="field" for="nt"><span>Delivery</span><select id="nt"><option value="any">Mixed</option>${Object.entries(TYPES).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('')}</select></label>
      <label class="field" for="ns"><span>Speed <output id="nso">${n.speed} mph</output></span><input id="ns" type="range" min="45" max="95" value="${n.speed}"></label>
      <label class="field" for="np"><span>Pitch</span><select id="np">${Object.entries(PITCHES).map(([k, t]) => `<option value="${k}">${t.name}: ${t.note.toLowerCase()}</option>`).join('')}</select></label>
      ${sw('slow', 'Slow motion')}${sw('repeat', 'Repeat the same ball')}${sw('path', 'Show the path before each ball')}${sw('info', 'Show the collision after each hit')}</div>`;
    const $ = i => p.querySelector(i), dis = () => { $('#ns').disabled = n.type === 'any'; }; $('#nt').value = n.type; $('#np').value = n.pitch; dis();
    $('#nt').onchange = e => { n.type = e.target.value; if (n.type !== 'any') { const m = TYPES[n.type].mph; n.speed = Math.round((m[0] + m[1]) / 2); $('#ns').value = n.speed; $('#nso').textContent = n.speed + ' mph'; } dis(); app.save(); };
    $('#np').onchange = e => { n.pitch = e.target.value; app.save(); }; $('#ns').oninput = e => { n.speed = +e.target.value; $('#nso').textContent = n.speed + ' mph'; app.save(); };
    click(p, { back: app.menu, play: () => app.start(MODES.nets), sw: (k, b) => { n[k] = !n[k]; b.setAttribute('aria-checked', n[k]); app.save(); } });
  },
  pause(p, app) {
    const nets = app.inn.rules.nets;
    p.innerHTML = `<h2>Paused</h2><p class="dim">${esc(nameOf(app.key))}. ${app.inn.runs} from ${app.inn.balls}.</p><button class="go" data-a="resume">Resume</button><div class="row">${nets ? '<button class="chip" data-a="nets">Change the delivery</button>' : ''}<button class="chip" data-a="again">Restart</button><button class="chip" data-a="settings">Settings</button><button class="chip" data-a="menu">Quit to menu</button></div>`;
    click(p, { resume: app.resume, again: app.again, menu: app.menu, settings: () => app.show('settings', 'pause'), nets: () => app.show('nets') });
  },
  over(p, app) {
    const i = app.inn, R = i.rules, r = app.result, won = i.result === 'won', L = i.log, plan = app.scout.notes(), n = v => L.filter(b => b.runs === v).length;
    const title = won ? (R.survive ? 'Survived' : R.id === 'hundred' ? 'A hundred!' : 'Target reached') : R.target || R.survive ? (i.out ? (i.out === 'bowled' ? 'Bowled' : 'Out') + (R.survive ? '' : `, ${R.target - i.runs} short`) : `${R.target - i.runs} short`) : i.out === 'bowled' ? 'Bowled' : i.out ? 'Hit into an out zone' : 'Over complete';
    p.innerHTML = `<div><p class="${won ? 'best' : 'dim'}">${title}</p><div class="big">${i.runs}</div>${r.best ? `<p class="best">New personal best${r.old ? `, up from ${r.old}` : ''}</p>` : app.bestAtStart ? `<p class="dim">${shortfall(i.runs, app.bestAtStart)}</p>` : ''}</div>
      ${R.balls === 6 ? `<div class="over6">${L.map(b => `<b class="n${b.out ? 'W' : b.runs}">${b.out ? 'W' : b.runs || '•'}</b>`).join('')}</div>` : ''}
      <dl class="facts">${fact('Balls', i.balls)}${fact('Strike rate', Math.round(strikeRate(i.runs, i.balls)))}${fact('Fours', n(4))}${fact('Sixes', n(6))}</dl>
      ${r.awards.length ? `<p class="best">${r.awards.map(k => AWARDS[k][0]).join(', ')} unlocked</p>` : ''}${R.daily ? `<p class="dim">${app.stats.daily.streak} day streak. Your first try of the day is the one that counts: ${app.stats.daily.results[app.day]?.runs ?? i.runs}.</p>` : ''}
      ${R.adaptive ? `<p>${plan.length ? `<b>The bowler's plan for you.</b> ${plan.join(' ')}` : '<b>The bowler is still watching you.</b> It needs a few more balls before it changes anything.'}</p>` : ''}
      <button class="go" data-a="again">${won || R.balls ? 'Play again' : 'Bat again'}</button>
      <div class="row">${app.hasOut ? '<button class="chip" data-a="rep" data-v="out">Replay the wicket</button>' : ''}${app.hasShot ? '<button class="chip" data-a="rep" data-v="shot">Replay best shot</button>' : ''}${R.daily ? '<button class="chip" data-a="share">Share result</button>' : ''}<button class="chip" data-a="menu">Menu</button></div>`;
    click(p, { again: app.again, menu: app.menu, rep: v => app.replay(v), share: async (_, b) => {
      const d = app.stats.daily.results[app.day], marks = { W: '🟨', 6: '🟥', 4: '🟧', 1: '🟩', 0: '⬛' }, text = `Willow daily over ${app.day}\n${d.runs} runs ${d.balls.map(x => marks[x]).join('')}`;
      try { if (navigator.share && self === top) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Could not copy'; }
    } });
  },
  how(p, app) {
    p.innerHTML = head('How to play') + `<p>Your thumb moves the bat, all the time. Nothing is automatic: the ball goes where the blade sends it.</p>
      <div class="list"><button disabled><b>Block</b><small>Hold the bat still behind the ball. It drops dead at your feet.</small></button><button disabled><b>Drive</b><small>Lift the bat back, then sweep forward. Meet the ball as the blade passes straight down.</small></button><button disabled><b>Loft</b><small>Meet it earlier, with the blade already angled up. More reward, more risk.</small></button><button disabled><b>High balls</b><small>Raise your hands first, or drop the bat back and leave it. It only matters if it hits the stumps.</small></button></div>
      <h3>Where it goes</h3><ul class="zones">${Object.values(ZONE_TYPES).map(z => `<li><i style="background:repeating-linear-gradient(120deg,${z.color} 0 6px,#14191B 6px 11px)"></i>${z.label === 'OUT' ? 'You are out' : z.label === '1' ? '1 run' : z.label + ' runs'}</li>`).join('')}</ul><p class="dim">Zones only count after you have hit the ball. A ball that stops first is a dot.</p>
      <button class="go" data-a="nets">Practise in the nets</button>${/iPhone/.test(navigator.userAgent) && !navigator.standalone && self === top ? '<p class="dim">To hide the Safari bars, tap Share, then Add to Home Screen, and open Willow from there.</p>' : ''}`;
    click(p, { back: app.menu, nets: () => app.show('nets') });
  },
  stats(p, app) {
    const S = app.stats, av = average(S), st = strengths(S), max = Math.max(1, ...Object.values(S.types).map(t => t.balls ? t.runs / t.balls : 0));
    const top = `<h3>High scores</h3><table class="tops">${highScores(S, dayKey()).map(m => `<tr><td>${esc(m.name)}${m.note ? `<small>${esc(m.note)}</small>` : ''}</td><td${m.value === null ? ' class="dim">Not played' : `>${esc(m.value)}`}</td></tr>`).join('')}</table>`;
    if (!S.innings) { p.innerHTML = head('Statistics') + '<p class="dim">Your numbers appear here after your first innings.</p><button class="go" data-a="play">Bat</button>' + top; return click(p, { back: app.menu, play: app.endless }); }
    p.innerHTML = head('Statistics') + top + `<h3>All innings</h3><dl class="facts">${fact('Highest', S.high)}${fact('Average', av === null ? 'Not out' : av.toFixed(1))}${fact('Strike rate', Math.round(strikeRate(S.runs, S.balls)))}${fact('Runs', S.runs)}${fact('Innings', S.innings)}${fact('Balls', S.balls)}${fact('Longest', `${S.longest} balls`)}${fact('Fours', S.fours)}${fact('Sixes', S.sixes)}${fact('Fifties', S.fifties)}${fact('Hundreds', S.hundreds)}${fact('Doubles', S.doubles)}${fact('Boundaries in a row', S.streakBest)}${fact('Bowled', S.dismissals.bowled)}${fact('Hit out', S.dismissals.caught)}${fact('Best daily streak', S.daily.best)}</dl>
      ${st.length > 1 ? `<p>You play <b>${st[0].name.toLowerCase()}</b> balls best. <b>${st.at(-1).name}</b> gives you the most trouble: out ${st.at(-1).outs} times in ${st.at(-1).balls} balls.</p>` : '<p class="dim">Face at least 8 balls of two types to see your strengths.</p>'}
      <h3>Runs a ball, by delivery</h3><div class="bars">${Object.entries(S.types).filter(([k]) => TYPES[k]).sort((a, b) => b[1].runs / b[1].balls - a[1].runs / a[1].balls).map(([k, t]) => `<span>${TYPES[k].name}</span><u><i style="width:${t.runs / t.balls / max * 100}%"></i></u><span>${(t.runs / t.balls).toFixed(1)}, out ${t.outs}/${t.balls}</span>`).join('')}</div>
      <h3>Achievements</h3><div class="awards">${Object.entries(AWARDS).map(([k, [n, d]]) => `<div class="${S.awards[k] ? '' : 'no'}"><b>${n}</b><small>${S.awards[k] ? esc(S.awards[k]) : d}</small></div>`).join('')}</div>
      <h3>Recent innings</h3><table><tr><th>Mode</th><th>Runs</th><th>Balls</th><th>Out</th></tr>${S.history.slice(0, 12).map(h => `<tr><td>${esc(nameOf(h.m))}</td><td>${esc(h.r)}</td><td>${esc(h.b)}</td><td>${h.o === 'caught' ? 'hit out' : esc(h.o || 'not out')}</td></tr>`).join('')}</table>
      <div class="row"><button class="chip" data-a="wipe">Reset statistics</button></div>`;
    let sure = false; click(p, { back: app.menu, wipe: (_, b) => { if (!sure) { sure = true; b.textContent = 'Tap again to erase everything'; return; } app.forget(); app.show('stats'); } });
  },
  settings(p, app, from) {
    const s = app.set, chips = (k, o) => `<div class="field"><span>${{ control: 'Controls', theme: 'Theme', replay: 'Wicket replay', lefty: 'Play from' }[k]}</span><div class="row">${o.map(([v, l]) => `<button class="chip" data-a="pick" data-v="${k}:${v}" aria-pressed="${String(s[k]) === String(v)}">${l}</button>`).join('')}</div></div>`;
    const range = (k, l, a, b, st) => `<label class="field" for="r-${k}"><span>${l} <output id="o-${k}">${s[k].toFixed(2)}</output></span><input id="r-${k}" type="range" min="${a}" max="${b}" step="${st}" value="${s[k]}"></label>`, sw = (k, l) => `<div class="field"><span>${l}</span><button class="switch" role="switch" aria-label="${l}" aria-checked="${s[k]}" data-a="sw" data-v="${k}"></button></div>`;
    p.innerHTML = head('Settings', 'back', from === 'pause' ? 'Done' : 'Back') + `<div>${chips('control', [['joystick', 'Joystick'], ['swipe', 'Swipe or mouse']])}${range('sensitivity', 'Sensitivity', 0.5, 2.5, 0.05)}${range('deadzone', 'Dead zone', 0, 0.3, 0.01)}${range('stickSize', 'Joystick size', 0.7, 1.5, 0.05)}${chips('lefty', [['false', 'Right hand'], ['true', 'Left hand']])}${sw('sideways', 'Play sideways when held upright')}${sw('sound', 'Sound')}${sw('haptics', 'Vibration')}${chips('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']])}${chips('replay', [['ask', 'On request'], ['auto', 'Always']])}</div>
      <h3>Calibrate</h3><div class="row" style="align-items:center;flex-wrap:nowrap;gap:18px"><div id="pad"><i></i></div><p id="padtext">Circle your thumb as wide as is comfortable, then let go. Willow sets the sensitivity so that reach is a full swing.</p></div>
      ${navigator.vibrate ? '' : '<p class="dim">This browser does not support vibration.</p>'}<p class="dim">Your scores stay on this device.</p>`;
    for (const k of ['sensitivity', 'deadzone', 'stickSize']) p.querySelector('#r-' + k).oninput = e => { s[k] = +e.target.value; p.querySelector('#o-' + k).textContent = s[k].toFixed(2); app.applySettings(); };
    const back = () => (from === 'pause' ? app.show('pause') : app.menu());
    click(p, { back, sw: (k, b) => { s[k] = !s[k]; b.setAttribute('aria-checked', s[k]); app.applySettings(); }, pick: v => { const [k, x] = v.split(':'); s[k] = x === 'true' ? true : x === 'false' ? false : x; const y = p.scrollTop; app.applySettings(); app.show('settings', from); p.scrollTop = y; } });
    const pad = p.querySelector('#pad'), knob = pad.firstElementChild; let far = 0, on = false;
    pad.onpointerdown = e => { on = true; far = 0; pad.setPointerCapture(e.pointerId); };
    pad.onpointermove = e => { if (!on) return; const b = pad.getBoundingClientRect(), m = app.input.map, o = m({ clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }), q = m(e), x = q.x - o.x, y = q.y - o.y; far = Math.max(far, Math.hypot(x, y)); knob.style.transform = `translate(${x}px,${y}px)`; };
    pad.onpointerup = pad.onpointercancel = () => { if (!on) return; on = false; knob.style.transform = ''; if (far < 20) return; s.sensitivity = Math.round(Math.max(0.5, Math.min(2.5, app.input.r / far)) * 20) / 20; app.applySettings(); p.querySelector('#r-sensitivity').value = s.sensitivity; p.querySelector('#o-sensitivity').textContent = s.sensitivity.toFixed(2); p.querySelector('#padtext').textContent = `Done. Sensitivity is now ${s.sensitivity.toFixed(2)}.`; };
  },
};
