// Game modes are data: how the bowling is seeded, when the innings ends and what counts as winning.
import { hashSeed } from '../rng.js';
import { PLAY_PITCHES } from '../config.js';
export const CHASES = [
  { id: 'c18', name: '18 from 6', target: 18, balls: 6, level: 20 },
  { id: 'c42', name: '42 from 18', target: 42, balls: 18, level: 45 },
  { id: 'last', name: 'Six off the last ball', target: 6, balls: 1, level: 60 },
  { id: 'york', name: 'Survive ten yorkers', survive: 10, balls: 10, types: ['yorker'], level: 60 },
];
export const MODES = {
  endless: { id: 'endless', name: 'Endless innings', blurb: 'One wicket. The bowling gets harder as you score.', ranked: true },
  six: { id: 'six', name: 'Six ball challenge', short: 'Most runs from six balls', blurb: 'As many as you can from six deliveries.', balls: 6, level: 30, ranked: true },
  daily: { id: 'daily', name: 'Daily over', short: 'Same six balls for all', blurb: 'The same six balls for everyone, new each day.', balls: 6, level: 45, ranked: true, daily: true },
  hundred: { id: 'hundred', name: 'The hundred', short: '100 in the fewest balls', blurb: 'Reach 100 in as few balls as you can.', target: 100, ranked: true },
  chase: { id: 'chase', name: 'Pressure chase', short: 'Four short targets', blurb: 'Four short scenarios with a target.', ranked: true },
  nets: { id: 'nets', name: 'Training nets', short: 'Practise any delivery', blurb: 'Pick a delivery, slow it down, practise. Nothing is recorded.', nets: true },
};
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
// Everyone gets the same pitch on the same day.
export const dayPitch = day => PLAY_PITCHES[hashSeed('willow-pitch-' + day) % PLAY_PITCHES.length];
