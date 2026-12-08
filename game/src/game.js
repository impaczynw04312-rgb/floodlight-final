// Floodlight Final — a 6-a-side cup run under the lights: quarter-final,
// semi-final and final against three different opponents, with a penalty
// shootout if a tie finishes level. Original teams, kits, players and
// slogans. Canvas 1280x720, zero network, WebAudio-synthesized sound. You
// are Harborlight (teal, attacking right); the AI runs Stonebridge (red),
// Kestrel City (violet) and Embervale (amber). Matches last 1/2/4 real
// minutes while the clock runs to 90:00. A broadcast desk under the pitch
// carries a tactical minimap, a live momentum graph with xG, and a
// commentary feed; full time brings player ratings, man of the match, the
// cup bracket and the trophy.
//
// v4 systems: SEASON CAREER — an eight-team Floodlight League table with
// fixtures, form and simulated results running beside the cup, a season hub
// (G) with a scout shortlist you can sign from your transfer budget, stadium
// upgrades (LED ring, pyro, rotating light-show beams) and dusk/night
// kickoffs; PLAYER CARDS — PAC/SHO/PAS/DRI/DEF/PHY attributes on every
// player that bend speed, shot power, passing and tackling, shown on a live
// broadcast card; TRAINING GROUND (D) — a 30-second target-shooting drill
// with cones, corner targets, streaks and a personal best; SET-PIECE
// DESIGNER — pick near-post, far-post or short routines on your corners and
// free kicks, with run arrows drawn on the pitch; DISCIPLINE & INJURIES —
// yellow/red cards, sendings-off, physio-treated knocks that slow a player
// until substituted; PRESS CONFERENCE — answer the media at full time and
// move fan and board confidence; BROADCAST UPGRADE — a two-voice commentary
// team (Voss + pundit Pryce), heatmap + pass-network tactical map, dynamic
// crowd chants and a Mexican wave that react to the score, and choreographed
// goal celebrations with pyro.
//
// v3 systems: TACTICS — four formations (2-2-1 Balanced, 3-1-1 Low Block,
// 1-2-2 Attack, All-Out) that really reposition your teammates, with a
// formation diagram in the broadcast desk; MANAGER — half-time team talks
// (Rally / Calm / Tactical), a three-man bench, substitutions and per-player
// fatigue that slows tired legs; CUP META — a Golden Boot race and assist /
// clean-sheet leaders tracked across all three ties, plus an achievements
// cabinet with unlock toasts; VAR REVIEW — every goal is checked against a
// computed offside line with a margin readout beside the replay inset;
// UNLOCKABLE KITS — Away, Midnight and Retro Harborlight kits earned by cup
// progress, each with its own shirt pattern; STADIUM LIFE — a waving tifo,
// pitch-side photographers with flashbulbs, a dugout with your bench,
// confetti cannons and an animated trophy lift for the champions.
//
// Controls: WASD/arrows move · Shift sprint (stamina) · hold Space charged
// shot (mouse aims) · X pass · C through-ball · Z tackle/pressure ·
// Q/Tab switch player · F change formation · B make a substitution ·
// mouse marker aims passes and shots · T stats ·
// menu: 1/2/3 difficulty, W weather (clear/rain/snow), L match length,
// F formation, K kit, G season hub, D training drill, N dusk/night ·
// season hub: 1/2/3 sign scout, U upgrade stadium, N kickoff time ·
// set-piece designer: 1 near post, 2 far post, 3 short ·
// half-time: 1/2/3 team talk · full time: 1/2/3 press conference, G hub ·
// shootout: mouse aims the kick or the dive, click/Space commits ·
// P pause · M mute · R restart.

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;
const statusEl = document.getElementById('status');

// ---------- seeded rng ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261208) || 20261208;
let rng = mulberry32(seed);
const rr = (a, b) => a + rng() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const len = (x, y) => Math.hypot(x, y) || 1;

// ---------- pitch geometry ----------
const P = { x: 104, y: 132, w: 1072, h: 452 };
P.r = P.x + P.w; P.b = P.y + P.h; P.cx = P.x + P.w / 2; P.cy = P.y + P.h / 2;
const GOAL_HALF = 54, GOAL_DEPTH = 30;
let MATCH_SECONDS = 120; // real seconds per match (menu: 60/120/240) = 90 match minutes

const TEAMS = [
  { name: 'Harborlight', short: 'HAR', kit: '#0e7c86', kit2: '#e8f6f7', shorts: '#083b4c', socks: '#0e7c86', trim: '#ffd166', slogan: 'EST. 1962' },
  null, // opponent slot, filled from OPPONENTS[G.stage] by applyStage()
];
const ROSTER = [
  [1, 'GK', 'M. Okafor'], [4, 'DF', 'J. Lindqvist'], [5, 'DF', 'R. Duarte'],
  [8, 'MF', 'T. Nakamura'], [10, 'MF', 'S. Adeyemi'], [9, 'FW', 'L. Marchetti'],
];
// The cup run: three ties, three kits, three squads. Win and advance;
// draw and it goes to penalties; lose and you retry the tie.
const STAGES = ['QUARTER-FINAL', 'SEMI-FINAL', 'FINAL'];
const OPPONENTS = [
  { name: 'Stonebridge', short: 'STO', slogan: 'THE MASONS', kit: '#c1272d', kit2: '#f4f4f8', shorts: '#1c1c22', socks: '#c1272d', trim: '#f4f4f8',
    roster: [[1, 'GK', 'B. Hartley'], [2, 'DF', 'C. Mensah'], [5, 'DF', 'I. Petrov'], [6, 'MF', 'D. Walsh'], [10, 'MF', 'R. Okafor'], [9, 'FW', 'T. Lindgren']] },
  { name: 'Kestrel City', short: 'KES', slogan: 'FLY KESTREL', kit: '#6d28d9', kit2: '#ffd166', shorts: '#241243', socks: '#6d28d9', trim: '#ffd166',
    roster: [[1, 'GK', 'S. Iversen'], [3, 'DF', 'M. Duarte'], [4, 'DF', 'J. Kaminski'], [8, 'MF', 'L. Moreau'], [11, 'MF', 'A. Haddad'], [19, 'FW', 'V. Sokolov']] },
  { name: 'Embervale', short: 'EMB', slogan: 'THE FORGE', kit: '#f2a007', kit2: '#1c1c22', shorts: '#1c1c22', socks: '#f2a007', trim: '#fff3d6',
    roster: [[1, 'GK', 'P. Varga'], [3, 'DF', 'D. Osei'], [6, 'DF', 'K. Brennan'], [7, 'MF', 'A. Petrides'], [11, 'MF', 'N. Kowalski'], [19, 'FW', 'E. Salazar']] },
];
const WEATHERS = ['Clear night', 'Rain', 'Snow'];
// formation anchors: u along own-goal -> opponent-goal, v across (-1..1)
const FORM = [[0.035, 0], [0.24, -0.46], [0.24, 0.46], [0.47, -0.32], [0.47, 0.32], [0.7, 0]];
const SKINS = ['#f2c79b', '#e0a878', '#b97a4e', '#8a5a34', '#6b4226', '#f7d7b5'];
const HAIRS = ['#201612', '#3a2415', '#0d0d0d', '#6e4a1f', '#222', '#4a2c14'];
const DIFFS = [
  { name: 'Amateur', aiSpeed: 0.86, react: 0.55, tackle: 0.3, gk: 0.45 },
  { name: 'Pro', aiSpeed: 0.97, react: 0.8, tackle: 0.48, gk: 0.62 },
  { name: 'Legend', aiSpeed: 1.08, react: 1.05, tackle: 0.66, gk: 0.78 },
];
const ADS = ['DRINK MOONFIZZ', 'FLY KESTREL AIR', 'TURBO SOCKS', 'NOODLE & CO', 'FLOODLIGHT CUP', 'GLOWWORM LAMPS', 'PICKLE POWER', 'STARLIGHT INN', 'HARBORLIGHT FC', 'BOOTS BY BRAMBLE'];

// ---------- v3: tactics — four formations, real anchor sets ----------
// anchors: [u along own-goal -> opponent-goal, v across -1..1] per squad slot
// (GK, DF, DF, MF, MF, FW). atk/def bend how high teammates push and press.
const FORMATIONS = [
  { name: '2-2-1', label: 'Balanced', atk: 0, def: 0, blurb: 'Even shape, two banks of two',
    anchors: [[0.035, 0], [0.24, -0.46], [0.24, 0.46], [0.47, -0.32], [0.47, 0.32], [0.7, 0]] },
  { name: '3-1-1', label: 'Low Block', atk: -46, def: 1, blurb: 'Three at the back, protect the lead',
    anchors: [[0.035, 0], [0.18, -0.55], [0.15, 0], [0.18, 0.55], [0.44, 0], [0.66, 0]] },
  { name: '1-2-2', label: 'Attack', atk: 52, def: -1, blurb: 'Twin strikers, full-backs fly',
    anchors: [[0.035, 0], [0.26, 0], [0.5, -0.5], [0.5, 0.5], [0.72, -0.3], [0.74, 0.3]] },
  { name: 'ALL-OUT', label: 'Kitchen Sink', atk: 96, def: -2, blurb: 'Everyone forward — keeper on halfway',
    anchors: [[0.16, 0], [0.42, -0.4], [0.42, 0.4], [0.62, -0.55], [0.64, 0.55], [0.8, 0]] },
];
const OPP_FORMATION = [1, 0, 2]; // Stonebridge sit deep, Kestrel balanced, Embervale attack
// ---------- v3: manager — the Harborlight bench ----------
const BENCH = [
  [12, 'MF', 'F. Osei', 'Engine room, fresh legs'],
  [14, 'FW', 'D. Petrov', 'Poacher, attacks crosses'],
  [17, 'DF', 'K. Byrne', 'No-nonsense stopper'],
];
const TEAM_TALKS = [
  { name: 'RALLY', desc: 'Raise the tempo: +morale, faster legs', icon: '🔥' },
  { name: 'CALM', desc: 'Breathe: fatigue melts away', icon: '🧘' },
  { name: 'TACTICAL', desc: 'New shape: switch formation free', icon: '♟' },
];
// ---------- v3: unlockable Harborlight kits (earned by cup progress) ----------
const KITS = [
  { name: 'Home Teal', unlock: 'Always available', kit: '#0e7c86', kit2: '#e8f6f7', shorts: '#083b4c', socks: '#0e7c86', trim: '#ffd166', pattern: 'hoop' },
  { name: 'Away Ivory', unlock: 'Win the quarter-final', kit: '#f2ead8', kit2: '#0e7c86', shorts: '#0e7c86', socks: '#f2ead8', trim: '#0e7c86', pattern: 'sash' },
  { name: 'Midnight', unlock: 'Win the semi-final', kit: '#17142b', kit2: '#ef476f', shorts: '#17142b', socks: '#ef476f', trim: '#ef476f', pattern: 'checker' },
  { name: 'Retro 1962', unlock: 'Lift the trophy', kit: '#0e7c86', kit2: '#ffd166', shorts: '#f2ead8', socks: '#ffd166', trim: '#ffd166', pattern: 'stripes' },
];
const OPP_PATTERNS = ['stripes', 'halves', 'checker']; // Stonebridge / Kestrel / Embervale shirts
// ---------- v3: cup meta — achievements cabinet ----------
const ACHIEVEMENTS = [
  { id: 'first-blood', icon: '⚽', name: 'First Blood', desc: 'Score your first cup goal' },
  { id: 'brace', icon: '✌', name: 'Brace Hero', desc: 'Two goals in one tie' },
  { id: 'hat-trick', icon: '🎩', name: 'Hat-Trick', desc: 'Three goals in one tie' },
  { id: 'comeback', icon: '↩', name: 'Comeback Kings', desc: 'Win after trailing' },
  { id: 'clean-sheet', icon: '🧤', name: 'Clean Sheet', desc: 'Shut the opponents out' },
  { id: 'super-sub', icon: '🪑', name: 'Super Sub', desc: 'A substitute scores' },
  { id: 'tactician', icon: '♟', name: 'Tactician', desc: 'Win after changing shape' },
  { id: 'shootout-hero', icon: '🎯', name: 'Shootout Hero', desc: 'Win a penalty shootout' },
  { id: 'golden-boot', icon: '👟', name: 'Golden Boot', desc: 'Finish top cup scorer' },
  { id: 'champions', icon: '🏆', name: 'Champions', desc: 'Lift the Floodlight trophy' },
];

// ---------- v4: player attributes (cards) ----------
const ATTR_KEYS = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];
const ATTR_BASE = { GK: [52, 30, 68, 44, 74, 78], DF: [66, 48, 66, 58, 80, 82], MF: [74, 66, 82, 78, 64, 70], FW: [86, 84, 70, 84, 42, 72] };
const ATTR_STAR = { // named stars sit above the role baseline
  'L. Marchetti': [91, 90, 74, 89, 44, 74], 'S. Adeyemi': [84, 76, 89, 86, 62, 72],
  'T. Nakamura': [80, 70, 87, 84, 66, 66], 'M. Okafor': [58, 32, 76, 48, 88, 84],
  'E. Salazar': [90, 88, 70, 87, 40, 76], 'V. Sokolov': [88, 86, 66, 82, 38, 80],
  'N. Kowalski': [82, 78, 84, 80, 60, 74], 'P. Varga': [56, 30, 72, 46, 86, 82],
};
const SCOUT_NOTES = {
  GK: 'Commands his box', DF: 'Reads danger early',
  MF: 'Threads the lines', FW: 'Clinical finisher',
};
function attrsFor(name, role) {
  if (ATTR_STAR[name]) return Object.fromEntries(ATTR_KEYS.map((k, i) => [k, ATTR_STAR[name][i]]));
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const base = ATTR_BASE[role] || ATTR_BASE.MF;
  return Object.fromEntries(ATTR_KEYS.map((k, i) => [k, clamp(base[i] + ((h >> (i * 2)) % 13) - 5, 28, 96)]));
}
const OVR_WEIGHTS = { GK: [0.05, 0.02, 0.18, 0.05, 0.42, 0.28], DF: [0.16, 0.04, 0.14, 0.08, 0.36, 0.22], MF: [0.16, 0.14, 0.3, 0.22, 0.1, 0.08], FW: [0.24, 0.3, 0.12, 0.22, 0.02, 0.1] };
const ovrOf = (attrs, role = 'MF') => Math.round(ATTR_KEYS.reduce((sum, k, i) => sum + attrs[k] * OVR_WEIGHTS[role][i], 0));
// ---------- v4: season career — league, scouts, stadium ----------
const LEAGUE_SEED = [ // eight-team Floodlight League, mid-season when the cup starts
  ['Harborlight', 'HAR', '#0e7c86', 5, 4, 1, 0, 11, 4], ['Embervale', 'EMB', '#f2a007', 5, 4, 0, 1, 12, 6],
  ['Kestrel City', 'KES', '#6d28d9', 5, 3, 1, 1, 9, 6], ['Northgate', 'NOR', '#2563eb', 5, 2, 2, 1, 7, 6],
  ['Stonebridge', 'STO', '#c1272d', 5, 2, 1, 2, 6, 7], ['Millbrook', 'MIL', '#16a34a', 5, 1, 2, 2, 5, 8],
  ['Portside', 'POR', '#db2777', 5, 1, 1, 3, 4, 10], ['Ashford', 'ASH', '#78716c', 5, 0, 2, 3, 3, 10],
];
function freshLeague() {
  return LEAGUE_SEED.map(([name, short, kit, p, w, d, l, gf, ga]) =>
    ({ name, short, kit, p, w, d, l, gf, ga, pts: w * 3 + d, form: [] }));
}
const SCOUT_TARGETS = [
  { num: 21, role: 'FW', name: 'R. Castellanos', cost: 30, note: 'Wonderkid striker, two-footed', attrs: { PAC: 93, SHO: 88, PAS: 68, DRI: 90, DEF: 36, PHY: 70 } },
  { num: 6, role: 'MF', name: 'H. Lindberg', cost: 22, note: 'Deep-lying playmaker, set-piece taker', attrs: { PAC: 70, SHO: 64, PAS: 92, DRI: 80, DEF: 72, PHY: 68 } },
  { num: 3, role: 'DF', name: 'O. Adebola', cost: 16, note: 'Towering centre-back, wins everything', attrs: { PAC: 68, SHO: 44, PAS: 62, DRI: 52, DEF: 90, PHY: 92 } },
];
const STADIUM_LEVELS = ['Floodlights', 'LED ring + big screen', 'Pyro + light show'];
const CELEBRATIONS = ['KNEE-SLIDE', 'ARMS WIDE TO THE FANS', 'BACKFLIP', 'POINT TO THE BADGE', 'DANCE BY THE CORNER FLAG'];

const G = {
  phase: 'menu', // menu | play | goal | setpiece | shootout | fulltime | paused
  prevPhase: 'play',
  diff: 1, weather: 0, matchLen: 120, muted: false, showStats: false,
  stage: 0, cupResults: [], shootout: null, shootoutWinner: null,
  momentum: [], mom: 0, momT: 0, trail: [], lastPasser: null, lastPassT: -99,
  t: 0, matchT: 0, score: [0, 0], scorers: [],
  players: [], controlled: null, charge: 0, charging: false,
  banner: '', bannerSub: '', bannerT: 0, setpiece: null, setT: 0,
  stats: null, commentary: [], tickerX: 0, confetti: [], crowdJump: 0,
  lastScorer: null, kickoffTeam: 0, frozen: false, shotMode: null,
  passTarget: null, aim: { x: P.r - 40, y: P.cy }, shake: 0,
  // v3 tactics / manager / cup-meta state
  formation: 0, formationChanges: 0, kit: 0, morale: 0,
  bench: [], subsLeft: 3, subBoard: null, halftimeDone: false, teamTalk: null,
  wasBehind: false, varCheck: null,
  cupGoals: {}, cupAssists: {}, cleanSheets: {}, achievements: [], toasts: [],
  // v4 season career / broadcast / discipline state
  league: freshLeague(), seasonResults: [], seasonRecorded: [], budget: 46,
  fans: 74, board: 68, stadium: 1, kickoff: 'night', signed: [], scouted: [],
  press: null, celebration: '', sayN: 0, heat: new Array(16 * 8).fill(0), heatT: 0,
  passLinks: {}, drill: null, drillBest: 0, returnPhase: 'menu', setRoutine: null,
};
const ball = { x: P.cx, y: P.cy, vx: 0, vy: 0, owner: null, lastTouch: 0, spin: 0, receiver: null, shotBy: null, looseT: 0 };

function freshStats() {
  return { poss: [0, 0], shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], fouls: [0, 0], corners: [0, 0], saves: [0, 0], xg: [0, 0] };
}
function anchor(team, i) {
  // v3 tactics: Harborlight follow the chosen formation, opponents theirs
  const form = team === 0 ? FORMATIONS[G.formation] : FORMATIONS[OPP_FORMATION[G.stage]];
  const [u, v] = form.anchors[i];
  const x = team === 0 ? P.x + u * P.w : P.r - u * P.w;
  return { x, y: P.cy + v * (P.h / 2 - 34) };
}
function applyStage() {
  TEAMS[1] = OPPONENTS[G.stage];
  TEAMS[1].pattern = OPP_PATTERNS[G.stage];
}
function applyKit() { // v3 unlockable kits repaint Harborlight (not rename it)
  const k = KITS[G.kit];
  TEAMS[0].kit = k.kit; TEAMS[0].kit2 = k.kit2; TEAMS[0].shorts = k.shorts;
  TEAMS[0].socks = k.socks; TEAMS[0].trim = k.trim; TEAMS[0].pattern = k.pattern;
}
function kitUnlocked(i) {
  const wins = G.cupResults.filter((r) => r && r.won).length;
  return i === 0 || wins >= i || G.achievements.includes('champions');
}
// ---------- v3 cup meta: Golden Boot race + achievements ----------
function cupTable(table) {
  return Object.entries(table).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
function unlock(id) {
  if (G.achievements.includes(id)) return;
  G.achievements.push(id);
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  G.toasts.push({ icon: a.icon, title: `ACHIEVEMENT · ${a.name}`, desc: a.desc, t: 4.2 });
  say(`Achievement unlocked: ${a.name} — ${a.desc}.`);
}
function setFormation(i, quiet) {
  G.formation = ((i % FORMATIONS.length) + FORMATIONS.length) % FORMATIONS.length;
  G.formationChanges++;
  const f = FORMATIONS[G.formation];
  if (!quiet) {
    G.banner = `TACTICS · ${f.name}`; G.bannerSub = `${f.label} — ${f.blurb}`; G.bannerT = 1.6;
    say(`Harborlight switch to ${f.name} (${f.label}). ${f.blurb}.`);
    announce(`Formation ${f.name}, ${f.label}.`);
  }
}
// ---------- v4 season career helpers ----------
const leagueSorted = () => [...G.league].sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
const leaguePos = (short) => leagueSorted().findIndex((t) => t.short === short) + 1;
function leagueApply(short, gf, ga) {
  const t = G.league.find((x) => x.short === short);
  if (!t) return;
  t.p++; t.gf += gf; t.ga += ga;
  if (gf > ga) { t.w++; t.pts += 3; t.form.push('W'); }
  else if (gf === ga) { t.d++; t.pts += 1; t.form.push('D'); }
  else { t.l++; t.form.push('L'); }
  if (t.form.length > 5) t.form.shift();
}
function recordSeason() { // cup tie also counts in the league; other fixtures simulated
  if (G.seasonRecorded.includes(G.stage)) return;
  G.seasonRecorded.push(G.stage);
  const [a, b] = G.score, won = matchWinner() === 0, drew = matchWinner() === null;
  leagueApply('HAR', a, b); leagueApply(TEAMS[1].short, b, a);
  G.seasonResults.unshift(`HAR ${a}–${b} ${TEAMS[1].short} (${STAGES[G.stage].toLowerCase()})`);
  const others = G.league.filter((t) => t.short !== 'HAR' && t.short !== TEAMS[1].short);
  for (let i = 0; i + 1 < others.length; i += 2) {
    const ga = Math.floor(rng() * 4), gb = Math.floor(rng() * 4);
    leagueApply(others[i].short, ga, gb); leagueApply(others[i + 1].short, gb, ga);
    G.seasonResults.unshift(`${others[i].short} ${ga}–${gb} ${others[i + 1].short}`);
  }
  G.seasonResults = G.seasonResults.slice(0, 7);
  const gate = Math.round(G.fans * 0.22) + (G.stadium - 1) * 6;
  const prize = won ? 26 : drew ? 12 : 6;
  G.budget += gate + prize;
  G.fans = clamp(G.fans + (won ? 6 : drew ? 1 : -5), 5, 99);
  G.board = clamp(G.board + (won ? 5 : drew ? 0 : -6), 5, 99);
  G.press = { done: false, choice: null, gate, prize };
  say(`League update: Harborlight sit ${leaguePos('HAR')}${['st', 'nd', 'rd'][leaguePos('HAR') - 1] || 'th'} — gate £${gate}k banked, budget £${G.budget}k.`);
}
function signScout(i) {
  const t = SCOUT_TARGETS[i];
  if (!t || G.scouted.includes(t.name)) return;
  if (G.budget < t.cost) { say(`Scout report: ${t.name} costs £${t.cost}k — budget is £${G.budget}k. Win ties, fill the coffers.`); return; }
  G.budget -= t.cost; G.scouted.push(t.name);
  G.signed.push({ num: t.num, role: t.role, name: t.name, note: t.note, attrs: t.attrs });
  G.bench.push({ num: t.num, role: t.role, name: t.name, note: t.note, attrs: t.attrs });
  G.fans = clamp(G.fans + 4, 5, 99);
  say(`TRANSFER DONE: ${t.name} signs for £${t.cost}k! ${t.note}. He joins the bench (B to bring him on).`);
  announce(`Signed ${t.name} for ${t.cost} thousand.`);
}
function upgradeStadium() {
  if (G.stadium >= 3) { say('The ground is already a cathedral of light — stadium maxed out.'); return; }
  const cost = G.stadium === 1 ? 35 : 55;
  if (G.budget < cost) { say(`Stadium upgrade to ${STADIUM_LEVELS[G.stadium]} costs £${cost}k — budget £${G.budget}k.`); return; }
  G.budget -= cost; G.stadium++;
  G.fans = clamp(G.fans + 5, 5, 99);
  say(`STADIUM UPGRADE: ${STADIUM_LEVELS[G.stadium - 1]} installed for £${cost}k. The old place glows.`);
  announce(`Stadium upgraded: ${STADIUM_LEVELS[G.stadium - 1]}.`);
}
function chantText() { // v4 dynamic crowd chant, reacts to score/clock/phase
  if (G.phase === 'fulltime' && matchWinner() === 0 && G.stage === 2) return '🎵 CHAMPIONS! CHAMPIONS! OLE OLE OLE! 🎵';
  if (G.phase === 'shootout') return '🎵 HAR-BOR-LIGHT! *clap clap clap* HAR-BOR-LIGHT! 🎵';
  if (G.phase === 'goal') return G.lastScorer && G.lastScorer.team === 0 ? '🎵 OLE OLE OLE OLE! HARBORLIGHT! 🎵' : '🎵 COME ON HARBORLIGHT, COME ON! 🎵';
  const mins = (G.matchT / MATCH_SECONDS) * 90;
  if (G.score[0] > G.score[1] && mins > 72) return '🎵 HOLD THE LINE! HOLD THE LINE! 🎵';
  if (G.score[0] < G.score[1]) return '🎵 ONE MORE GOAL! ONE MORE GOAL! 🎵';
  if (G.score[0] > G.score[1]) return '🎵 WE ARE HARBORLIGHT, SUPER HARBORLIGHT! 🎵';
  return '🎵 HAR-BOR-LIGHT! HAR-BOR-LIGHT! 🎵';
}
function pressAnswer(i) { // v4 post-match press conference
  if (!G.press || G.press.done) return;
  const won = matchWinner() === 0;
  const lines = [
    ['Praise the fans', () => { G.fans = clamp(G.fans + 7, 5, 99); return 'The away end roars approval — fan confidence surges.'; }],
    ['Credit the players', () => { G.morale = 1; G.board = clamp(G.board + 3, 5, 99); return 'Dressing room delighted — morale up for the next tie.'; }],
    [won ? 'Stay humble' : 'Own the defeat', () => { G.board = clamp(G.board + 6, 5, 99); return 'The board nods along — steady hands, clear plan.'; }],
  ];
  G.press.done = true; G.press.choice = lines[i][0];
  say(`Press conference — "${lines[i][0]}." ${lines[i][1]()}`);
  announce(`Press conference: ${lines[i][0]}. Fans ${G.fans} percent, board ${G.board} percent.`);
}
// ---------- v4 training ground: 30-second target drill ----------
function startTraining() {
  applyStage(); applyKit();
  G.returnPhase = 'menu';
  G.drill = { t: 30, score: 0, shots: 0, streak: 0, target: 0, resetT: 0 };
  G.players = []; resetPositions(0);
  placeDrillBall();
  G.phase = 'training';
  say('Training ground: hit the gold corner target. Streaks multiply. Esc to finish.');
  announce('Training drill. Aim with the mouse, hold Space to shoot at the gold target.');
}
function placeDrillBall() {
  const fw = teamPlayers(0)[5];
  fw.x = 880; fw.y = P.cy + 40; fw.face = 1;
  G.controlled = fw;
  ball.owner = fw; ball.x = fw.x + 18; ball.y = fw.y + 12; ball.vx = ball.vy = 0; ball.shotBy = null;
  const gk = teamPlayers(1)[0]; gk.x = P.r - 16; gk.y = P.cy;
  teamPlayers(0).slice(0, 5).forEach((p, i) => { p.x = 300 + i * 90; p.y = P.y + 60 + (i % 2) * 330; });
  teamPlayers(1).slice(1).forEach((p, i) => { p.x = 1050; p.y = P.y + 70 + i * 78; });
}
const DRILL_TARGETS = () => [
  { x: P.r - 8, y: P.cy - GOAL_HALF + 14 }, { x: P.r - 8, y: P.cy + GOAL_HALF - 14 },
  { x: P.r - 8, y: P.cy - 18 }, { x: P.r - 8, y: P.cy + 18 },
];
function updateTraining(dt) {
  const d = G.drill;
  if (!d) return;
  d.t -= dt;
  if (d.t <= 0) { exitTraining(); return; }
  if (G.charging && ball.owner === G.controlled) G.charge = clamp(G.charge + dt * 1.5, 0, 1);
  if (!ball.owner) {
    const target = DRILL_TARGETS()[d.target];
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 180 && Math.hypot(ball.x - target.x, ball.y - target.y) < 30) {
      d.streak++; const pts = 100 + d.streak * 25;
      d.score += pts; d.target = (d.target + 1 + Math.floor(rng() * 3)) % 4;
      say(`Top bins! +${pts} — streak x${d.streak}.`);
      sfx.cheer(); spawnConfetti(36); placeDrillBall(); return;
    }
    if (ball.x > P.r + 16 || ball.x < P.x - 16 || ball.y < P.y - 10 || ball.y > P.b + 10 || sp < 40) {
      if (ball.x > P.r + 8 && Math.abs(ball.y - P.cy) < GOAL_HALF) { d.score += 40; say('In the net, off target: +40.'); }
      else { d.streak = 0; say('Wide of the target — streak gone. Again!'); }
      d.target = (d.target + 1) % 4;
      placeDrillBall(); return;
    }
  }
}
function exitTraining() {
  const d = G.drill;
  if (d && d.score > G.drillBest) G.drillBest = d.score;
  if (d && d.score >= 400) { G.morale = 1; say(`Drill complete: ${d.score} pts — sharp finishing, morale up! Best ${G.drillBest}.`); }
  else if (d) say(`Drill complete: ${d.score} pts. Best ${G.drillBest} — 400+ earns a morale boost.`);
  G.drill = null; G.charging = false;
  G.phase = 'menu'; resetPositions(0);
}
function makePlayers() {
  const prev = G.players; // keep per-player event stats across kickoff resets (ratings)
  G.players = [];
  for (let team = 0; team < 2; team++) {
    const roster = team === 0 ? ROSTER : OPPONENTS[G.stage].roster;
    roster.forEach(([num0, role0, name0], i) => {
      const before = prev.find((q) => q.team === team && q.idx === i);
      const [num, role, name] = before && before.isSub ? [before.num, before.role, before.name] : [num0, role0, name0];
      const attrs = (before && before.isSub && before.attrs) || attrsFor(name, role);
      const a = anchor(team, i);
      G.players.push({
        team, idx: i, num, role, name, x: a.x, y: a.y, vx: 0, vy: 0,
        face: team === 0 ? 1 : -1, run: rr(0, 6), stamina: 1,
        fatigue: (prev.find((q) => q.team === team && q.idx === i) || {}).fatigue || 0,
        isSub: (prev.find((q) => q.team === team && q.idx === i) || {}).isSub || false,
        skin: SKINS[(i + team * 3) % SKINS.length], hair: HAIRS[(i * 2 + team) % HAIRS.length],
        think: rr(0, 0.4), tx: a.x, ty: a.y, dive: 0, diveDir: 0, lunge: 0, cool: 0, celebrate: 0,
        attrs, yellow: before ? before.yellow || 0 : 0, sentOff: before ? !!before.sentOff : false,
        injured: before ? before.injured || 0 : 0,
        ev: (prev.find((q) => q.team === team && q.idx === i) || {}).ev ||
          { goals: 0, assists: 0, shots: 0, passes: 0, tackles: 0, saves: 0, touches: 0 },
      });
    });
  }
}
const teamPlayers = (t) => G.players.filter((p) => p.team === t);
const goalX = (team) => (team === 0 ? P.r : P.x); // goal a team attacks
const ownGoalX = (team) => (team === 0 ? P.x : P.r);
function clockText() {
  const mins = (G.matchT / MATCH_SECONDS) * 90;
  const m = Math.floor(mins), s = Math.floor((mins - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function say(line) {
  // v4 broadcast duo: Mara Voss calls it, pundit Eddie Pryce chips in every third line
  G.sayN++;
  const who = G.sayN % 3 === 0 ? 'PRYCE' : 'VOSS';
  G.commentary.push(`${who}: ${line}`);
  if (G.commentary.length > 14) G.commentary.shift();
}
function announce(text) { statusEl.textContent = text; }

// ---------- audio (all synthesized) ----------
let AC = null, crowdGain = null;
function audio() {
  if (AC || G.muted) return AC;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; d[i] = last * 3.2; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.4;
    crowdGain = AC.createGain(); crowdGain.gain.value = 0.05;
    src.connect(f).connect(crowdGain).connect(AC.destination); src.start();
  } catch { AC = null; }
  return AC;
}
function tone(freq, dur, type = 'sine', vol = 0.15, slide = 0) {
  if (!audio() || G.muted) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  kick: (p = 1) => tone(90 + p * 40, 0.12, 'sine', 0.25, -50),
  whistle: (n = 1) => { for (let i = 0; i < n; i++) setTimeout(() => tone(2350, 0.22, 'square', 0.05), i * 300); },
  post: () => tone(1180, 0.5, 'triangle', 0.18, -300),
  cheer: () => { if (crowdGain) { crowdGain.gain.cancelScheduledValues(AC.currentTime); crowdGain.gain.setValueAtTime(0.32, AC.currentTime); crowdGain.gain.exponentialRampToValueAtTime(0.05, AC.currentTime + 3.5); } },
  tackle: () => tone(140, 0.09, 'triangle', 0.14, -60),
};

// ---------- match flow ----------
function resetPositions(kickoffTeam) {
  makePlayers();
  ball.x = P.cx; ball.y = P.cy; ball.vx = ball.vy = 0; ball.receiver = null; ball.shotBy = null;
  const fw = teamPlayers(kickoffTeam)[5], mf = teamPlayers(kickoffTeam)[4];
  fw.x = P.cx - (kickoffTeam === 0 ? 16 : -16); fw.y = P.cy - 8;
  mf.x = P.cx - (kickoffTeam === 0 ? 44 : -44); mf.y = P.cy + 26;
  ball.owner = fw; ball.lastTouch = kickoffTeam;
  G.controlled = teamPlayers(0)[5];
  if (kickoffTeam === 1) switchControlled(true);
}
function startMatch() {
  applyStage(); applyKit();
  MATCH_SECONDS = G.matchLen;
  G.bench = BENCH.map(([num, role, name, note]) => ({ num, role, name, note })).concat(G.signed);
  G.heat = new Array(16 * 8).fill(0); G.passLinks = {}; G.press = null; G.celebration = '';
  G.subsLeft = 3; G.subBoard = null; G.halftimeDone = false; G.teamTalk = null;
  G.morale = 0; G.wasBehind = false; G.formationChanges = 0; G.varCheck = null;
  rng = mulberry32(seed + (G.diff * 7919) + G.stage * 104729);
  G.score = [0, 0]; G.scorers = []; G.stats = freshStats();
  G.matchT = 0; G.commentary = []; G.confetti = [];
  G.momentum = []; G.mom = 0; G.momT = 0; G.trail = []; G.shootout = null; G.shootoutWinner = null;
  G.players = []; // fresh event stats for the new tie
  say(`Welcome to the Floodlight Cup ${STAGES[G.stage].toLowerCase()} — Harborlight in teal, ${TEAMS[1].name} in ${G.stage === 2 ? 'amber' : G.stage === 1 ? 'violet' : 'red'}.`);
  say(`One tie, winner advances${G.stage === 2 ? ' — and lifts the trophy' : ''}. Level at full time means penalties.`);
  resetPositions(0);
  G.phase = 'play'; sfx.whistle(1);
  announce(`Kickoff. Harborlight versus ${TEAMS[1].name}, ${STAGES[G.stage].toLowerCase()}.`);
}
function matchWinner() {
  if (G.shootoutWinner !== null) return G.shootoutWinner;
  return G.score[0] === G.score[1] ? null : (G.score[0] > G.score[1] ? 0 : 1);
}
function finishMatch() {
  G.phase = 'fulltime'; sfx.whistle(3); sfx.cheer(); G.crowdJump = 3;
  const won = matchWinner() === 0;
  G.cupResults[G.stage] = { opp: TEAMS[1].short, score: [...G.score], pens: G.shootout ? [...G.shootout.score] : null, won };
  // v3 cup meta at full time: clean sheets + cabinet checks
  if (G.score[1] === 0) {
    const gk = teamPlayers(0)[0];
    G.cleanSheets[gk.name] = (G.cleanSheets[gk.name] || 0) + 1;
    unlock('clean-sheet');
  }
  if (won && G.wasBehind) unlock('comeback');
  if (won && G.formationChanges > 0) unlock('tactician');
  if (won && G.shootout) unlock('shootout-hero');
  if (won && G.stage === 2) {
    unlock('champions');
    const boot = cupTable(G.cupGoals)[0];
    if (boot && ROSTER.concat(BENCH).some((r) => r[2] === boot.name)) unlock('golden-boot');
    spawnCannons();
  }
  recordSeason(); // v4 league table, gate money, press conference queued
  spawnConfetti(won ? 190 : 60);
  const [a, b] = G.score;
  say(G.shootout ? `Harborlight ${won ? 'win' : 'lose'} the shootout ${G.shootout.score[0]}–${G.shootout.score[1]} after a ${a}–${b} draw!` :
    won ? (G.stage === 2 ? `Full time! Harborlight lift the Floodlight trophy, ${a}–${b}!` : `Full time! Harborlight advance, ${a}–${b}.`) :
    `Full time. ${TEAMS[1].name} win ${b}–${a} — Harborlight must retry the tie.`);
  announce(`Full time. Harborlight ${a}, ${TEAMS[1].name} ${b}.`);
}
function advanceCup() { // full-time button / Enter
  if (matchWinner() === 0 && G.stage < 2) { G.stage++; startMatch(); }
  else if (matchWinner() === 0) { // champions: new cup run (cabinet + kits stay earned)
    G.stage = 0; G.cupResults = []; G.cupGoals = {}; G.cupAssists = {}; G.cleanSheets = {};
    G.seasonRecorded = []; G.league = freshLeague(); G.seasonResults = [];
    startMatch();
  }
  else startMatch(); // retry the tie
}
// ---- penalty shootout: best of five, then sudden death ----
function startShootout() {
  G.phase = 'shootout';
  G.shootout = { round: 1, turn: 0, score: [0, 0], kicks: [[], []], state: 'aim', t: 0, result: '', from: null, to: null, diveTo: null, scored: false };
  say('Level at full time — penalties will decide it. Harborlight to take first.');
  sfx.whistle(2); G.crowdJump = 2;
  setupKick();
  announce('Penalty shootout. Aim with the mouse, click or press Space.');
}
function setupKick() {
  const so = G.shootout;
  const shootTeam = so.turn, gkTeam = 1 - so.turn;
  // everyone else lines up on halfway; shooter on the spot, keeper on his line
  G.players.forEach((p) => { p.x = P.cx + (p.team === 0 ? -52 : 52); p.y = 196 + p.idx * 65; p.vx = p.vy = 0; p.dive = 0; p.face = p.team === 0 ? 1 : -1; });
  const shooter = teamPlayers(shootTeam)[5], gk = teamPlayers(gkTeam)[0];
  shooter.x = P.r - 132; shooter.y = P.cy + 14; shooter.face = 1;
  gk.x = P.r - 14; gk.y = P.cy; gk.face = -1;
  ball.owner = null; ball.x = P.r - 104; ball.y = P.cy; ball.vx = ball.vy = 0;
  so.shooter = shooter; so.gk = gk; so.state = 'aim'; so.t = 0; so.result = '';
  G.controlled = shootTeam === 0 ? shooter : gk;
  G.aim = { x: P.r - 4, y: P.cy - 38 };
}
function takeKick() {
  const so = G.shootout;
  if (!so || so.state !== 'aim') return;
  const aimY = clamp(G.aim.y, P.cy - GOAL_HALF - 34, P.cy + GOAL_HALF + 34);
  let target, dive;
  if (so.turn === 0) { // you shoot; AI keeper guesses a zone
    target = { x: P.r + 6, y: aimY };
    dive = { x: P.r - 16, y: P.cy + [-42, 0, 42][Math.floor(rng() * 3)] + rr(-12, 12) };
  } else { // AI shoots at a corner; you dive where you aim
    target = { x: P.r + 6, y: P.cy + (rng() < 0.5 ? -1 : 1) * rr(26, 50) };
    dive = { x: P.r - 16, y: clamp(G.aim.y, P.cy - GOAL_HALF, P.cy + GOAL_HALF) };
  }
  const missed = Math.abs(target.y - P.cy) > GOAL_HALF;
  const saved = !missed && Math.hypot(target.x - dive.x, target.y - dive.y) < (so.turn === 0 ? 40 : 52);
  so.scored = !missed && !saved;
  so.from = { x: ball.x, y: ball.y }; so.to = target; so.diveTo = dive;
  so.state = 'fly'; so.t = 0;
  so.shooter.face = 1; sfx.kick(1);
}
function settleKick() {
  const so = G.shootout;
  so.kicks[so.turn].push(so.scored ? 'G' : 'X');
  if (so.scored) { so.score[so.turn]++; so.shooter.ev.goals++; sfx.cheer(); G.crowdJump = 2; if (so.turn === 0) spawnConfetti(50); }
  else so.gk.ev.saves++;
  so.result = so.scored ? (so.turn === 0 ? 'SCORED!' : `${TEAMS[1].name} score`) :
    (Math.abs(so.to.y - P.cy) > GOAL_HALF ? 'WIDE!' : (so.turn === 0 ? 'SAVED!' : 'YOU SAVE IT!'));
  say(`Penalty ${so.round}: ${so.shooter.name} — ${so.result} Shootout ${so.score[0]}–${so.score[1]}.`);
  so.state = 'result'; so.t = 0;
}
function shootoutDecided() {
  const so = G.shootout, [a, b] = so.score, taken = [so.kicks[0].length, so.kicks[1].length];
  if (taken[0] >= 5 && taken[1] >= 5) return taken[0] === taken[1] && a !== b ? (a > b ? 0 : 1) : null;
  const left = [5 - taken[0], 5 - taken[1]];
  if (a > b + left[1]) return 0;
  if (b > a + left[0]) return 1;
  return null;
}
function updateShootout(dt) {
  const so = G.shootout;
  if (!so) return;
  so.t += dt;
  if (so.state === 'aim') {
    if (so.turn === 1) so.gk.y = clamp(G.aim.y, P.cy - GOAL_HALF + 6, P.cy + GOAL_HALF - 6); // you set the dive
    else so.gk.y = P.cy + Math.sin(G.t * 3.2) * 20; // keeper bounces on his line
    so.shooter.run += dt * 3;
  } else if (so.state === 'fly') {
    const k = clamp(so.t / 0.5, 0, 1);
    ball.x = so.from.x + (so.to.x - so.from.x) * k;
    ball.y = so.from.y + (so.to.y - so.from.y) * k;
    ball.spin += dt * 14;
    so.gk.x = (P.r - 14) + (so.diveTo.x - (P.r - 14)) * k;
    so.gk.y = P.cy + (so.diveTo.y - P.cy) * k;
    so.gk.dive = 0.4; so.gk.diveDir = so.diveTo.y >= P.cy ? 1 : -1;
    if (k >= 1) settleKick();
  } else if (so.state === 'result' && so.t > 1.5) {
    const winner = shootoutDecided();
    if (winner !== null) { G.shootoutWinner = winner; finishMatch(); return; }
    if (so.turn === 1) so.round++;
    so.turn = 1 - so.turn;
    setupKick();
  }
}
function rating(p) {
  const e = p.ev;
  return clamp(6.4 + e.goals * 1.05 + e.assists * 0.65 + e.shots * 0.07 + e.passes * 0.014 +
    e.tackles * 0.17 + e.saves * 0.34 + e.touches * 0.008, 5.2, 10);
}
function endMatch() {
  if (G.score[0] === G.score[1]) { startShootout(); return; }
  finishMatch();
}
function spawnConfetti(n) {
  const cols = ['#ffd166', '#0e7c86', '#f2a007', '#e8f6f7', '#ef476f', '#8ecae6'];
  for (let i = 0; i < n; i++) G.confetti.push({
    x: rr(P.x, P.r), y: rr(-30, P.y + 60), vx: rr(-26, 26), vy: rr(38, 105),
    rot: rr(0, 6.28), vr: rr(-4, 4), c: cols[i % cols.length], s: rr(4, 8),
  });
}
function spawnCannons() { // v3 confetti cannons at both corners
  const cols = ['#ffd166', '#0e7c86', '#f2a007', '#e8f6f7', '#ef476f'];
  for (const cx of [P.x + 6, P.r - 6]) for (let i = 0; i < 55; i++) {
    const dir = cx < P.cx ? 1 : -1;
    G.confetti.push({ x: cx, y: P.b - 4, vx: dir * rr(60, 240), vy: rr(-330, -150),
      rot: rr(0, 6.28), vr: rr(-6, 6), c: cols[i % cols.length], s: rr(4, 8) });
  }
}
function goalScored(team, scorer) {
  G.score[team]++;
  if (G.score[0] < G.score[1]) G.wasBehind = true;
  const minute = Math.max(1, Math.round((G.matchT / MATCH_SECONDS) * 90));
  G.scorers.push({ team, name: scorer ? scorer.name : 'Unknown', minute });
  G.lastScorer = scorer;
  // v3 VAR review: offside line = second-last defender, margin in metres
  const defenders = teamPlayers(1 - team).map((p) => p.x).sort((a, b) => (team === 0 ? b - a : a - b));
  const lineX = defenders[1] ?? (team === 0 ? P.r : P.x);
  const marginPx = scorer ? (team === 0 ? lineX - scorer.x : scorer.x - lineX) : 60;
  G.varCheck = { team, lineX, margin: marginPx / 11.9, verdict: marginPx >= -14 ? 'GOAL STANDS' : 'GOAL STANDS · LEVEL' };
  if (scorer) {
    scorer.ev.goals++;
    G.cupGoals[scorer.name] = (G.cupGoals[scorer.name] || 0) + 1; // Golden Boot race
    if (team === 0) {
      unlock('first-blood');
      if (scorer.ev.goals === 2) unlock('brace');
      if (scorer.ev.goals === 3) unlock('hat-trick');
      if (scorer.isSub) unlock('super-sub');
    }
    if (G.lastPasser && G.lastPasser.team === team && G.lastPasser !== scorer && G.matchT - G.lastPassT < 8) {
      G.lastPasser.ev.assists++;
      G.cupAssists[G.lastPasser.name] = (G.cupAssists[G.lastPasser.name] || 0) + 1;
    }
  }
  G.mom += team === 0 ? 1.6 : -1.6;
  G.phase = 'goal'; G.bannerT = 2.6; G.crowdJump = 2.6; G.shake = 5;
  G.banner = 'GOAL!';
  G.bannerSub = `${scorer ? scorer.name : ''} · ${TEAMS[0].short} ${G.score[0]}–${G.score[1]} ${TEAMS[1].short} · ${minute}'`;
  ball.owner = null; ball.vx *= 0.25; ball.vy *= 0.25;
  if (scorer) scorer.celebrate = 2.6;
  // v4 choreographed celebration: scorer's signature move, teammates pile in
  G.celebration = scorer ? `${CELEBRATIONS[scorer.idx % CELEBRATIONS.length]} · ${scorer.name}` : '';
  teamPlayers(team).forEach((p) => { if (p !== scorer && !p.sentOff) p.celebrate = 2.2; });
  spawnConfetti(130); if (team === 0) spawnCannons();
  sfx.cheer(); sfx.whistle(1);
  say(`GOAL! ${scorer ? scorer.name : 'A finish'} for ${TEAMS[team].name} — ${G.score[0]}–${G.score[1]} on ${minute} minutes!`);
  announce(`Goal for ${TEAMS[team].name}. Score ${G.score[0]} to ${G.score[1]}.`);
}
function setPiece(kind, team, x, y, note) {
  G.phase = 'setpiece';
  // v4 set-piece designer: your corners/free kicks wait for a routine pick
  const designer = team === 0 && (kind === 'corner' || kind === 'free-kick');
  G.setRoutine = designer ? 'pick' : null;
  G.setT = designer ? 7 : 1.35;
  G.setpiece = { kind, team, x: clamp(x, P.x + 14, P.r - 14), y: clamp(y, P.y + 14, P.b - 14) };
  G.banner = note; G.bannerSub = ''; G.bannerT = 1.35;
  ball.x = G.setpiece.x; ball.y = G.setpiece.y; ball.vx = ball.vy = 0;
  ball.receiver = null; ball.shotBy = null;
  const taker = kind === 'goal-kick' ? teamPlayers(team)[0]
    : teamPlayers(team).slice(1).sort((a, b) => dist(a, ball) - dist(b, ball))[0];
  taker.x = ball.x - (team === 0 ? 20 : -20); taker.y = ball.y + 6;
  ball.owner = taker; ball.lastTouch = team;
  if (kind === 'free-kick') { // wall of two opponents between ball and goal
    const gx = goalX(team), dx = gx - ball.x, dy = P.cy - ball.y, l = len(dx, dy);
    teamPlayers(1 - team).slice(1, 3).forEach((p, i) => {
      p.x = ball.x + (dx / l) * 92; p.y = ball.y + (dy / l) * 92 + (i - 0.5) * 30;
    });
  }
  if (team === 0 && taker.role !== 'GK') G.controlled = taker;
  say(designer ? `${note} — set-piece designer open: 1 near post, 2 far post, 3 short.` : note + '.');
}
function executeRoutine(i) { // v4 set-piece designer routines
  if (G.phase !== 'setpiece' || G.setRoutine !== 'pick') return;
  const taker = ball.owner;
  if (!taker) return;
  G.setRoutine = null; G.phase = 'play'; sfx.whistle(1);
  const mates = teamPlayers(0).filter((m) => m !== taker && m.role !== 'GK' && !m.sentOff);
  if (i === 2) { say('Short routine — Harborlight keep it and work the angle.'); doPass(taker, false); return; }
  const tx = P.r - 74, ty = P.cy + (i === 0 ? -44 : 44) * (ball.y < P.cy ? 1 : -1);
  const runner = mates.sort((a, b) => dist(a, { x: tx, y: ty }) - dist(b, { x: tx, y: ty }))[0];
  say(i === 0 ? `Near-post flick-on routine — ${runner.name} attacks it!` : `Far-post overload — ${runner.name} rises at the back stick!`);
  ball.receiver = runner;
  G.stats.passes[0]++; taker.ev.passes++; G.lastPasser = taker; G.lastPassT = G.matchT;
  kickBall(taker, tx, ty, 560, 'cross');
}

// ---------- v3 manager: substitutions + half-time team talk ----------
function makeSubstitution() {
  if (G.phase !== 'play' || G.subsLeft <= 0 || !G.bench.length) return;
  const out = teamPlayers(0).filter((p) => p.role !== 'GK' && (p !== ball.owner || p.injured) && !p.sentOff)
    .sort((a, b) => (b.injured - a.injured) || (b.fatigue - a.fatigue))[0];
  if (!out) return;
  const incoming = G.bench.shift();
  G.subsLeft--;
  G.subBoard = { out: `${out.num} ${out.name}`, inn: `${incoming.num} ${incoming.name}`, t: 3.4 };
  say(`Substitution: ${incoming.name} (${incoming.note.toLowerCase()}) replaces ${out.name}. ${G.subsLeft} changes left.`);
  announce(`Substitution. ${incoming.name} on for ${out.name}.`);
  out.num = incoming.num; out.role = incoming.role; out.name = incoming.name;
  out.isSub = true; out.fatigue = 0; out.stamina = 1; out.injured = 0; out.yellow = 0;
  out.attrs = incoming.attrs || attrsFor(incoming.name, incoming.role);
  out.ev = { goals: 0, assists: 0, shots: 0, passes: 0, tackles: 0, saves: 0, touches: 0 };
  out.celebrate = 0.8;
  sfx.whistle(1);
}
function startHalftime() {
  G.halftimeDone = true;
  G.phase = 'halftime'; G.charging = false;
  sfx.whistle(2); G.crowdJump = 1.2;
  say(`Half-time: Harborlight ${G.score[0]}–${G.score[1]} ${TEAMS[1].name}. The manager has words in the dressing room…`);
  announce(`Half time. Choose a team talk: 1 Rally, 2 Calm, 3 Tactical.`);
}
function chooseTalk(i) {
  if (G.phase !== 'halftime') return;
  G.teamTalk = TEAM_TALKS[i].name;
  if (i === 0) { G.morale = 1; say('RALLY! Harborlight come out flying — tempo up, legs pumping.'); }
  if (i === 1) {
    teamPlayers(0).forEach((p) => { p.fatigue = Math.max(0, p.fatigue - 0.45); p.stamina = 1; });
    say('CALM. Breathing slows, heads clear — fatigue melts away.');
  }
  if (i === 2) { setFormation(G.formation + 1, true); say(`TACTICAL. New shape for the second half: ${FORMATIONS[G.formation].name} ${FORMATIONS[G.formation].label}.`); }
  resetPositions(1); // opponents kick off the second half
  G.phase = 'play'; sfx.whistle(1);
  G.banner = 'SECOND HALF'; G.bannerSub = `${G.teamTalk} talk · ${FORMATIONS[G.formation].name} ${FORMATIONS[G.formation].label} · HAR ${G.score[0]}–${G.score[1]} ${TEAMS[1].short}`;
  G.bannerT = 1.8;
}

// ---------- actions ----------
function kickBall(p, tx, ty, speed, kind) {
  const dx = tx - ball.x, dy = ty - ball.y, l = len(dx, dy);
  ball.vx = (dx / l) * speed; ball.vy = (dy / l) * speed;
  ball.owner = null; ball.lastTouch = p.team; ball.looseT = 0;
  ball.shotBy = kind === 'shot' ? p : null;
  p.face = dx >= 0 ? 1 : -1;
  sfx.kick(clamp(speed / 700, 0.3, 1.4));
}
function doPass(p, through) {
  const mates = teamPlayers(p.team).filter((m) => m !== p && m.role !== 'GK' && !m.sentOff);
  let target;
  if (p.team === 0) {
    // best mate toward the mouse aim marker
    target = mates.sort((a, b) => dist(a, G.aim) - dist(b, G.aim))[0];
  } else {
    target = mates.sort((a, b) => (Math.abs(goalX(1) - a.x) + rr(0, 260)) - (Math.abs(goalX(1) - b.x) + rr(0, 260)))[0];
  }
  if (!target) return;
  const dir = p.team === 0 ? 1 : -1;
  const tx = through ? target.x + dir * 130 : target.x + target.vx * 0.35;
  const ty = through ? target.y + (target.y < P.cy ? -30 : 30) : target.y + target.vy * 0.35;
  const d = Math.hypot(tx - ball.x, ty - ball.y);
  ball.receiver = target;
  if (p.team === 0) { // v4 pass-network tracking for the tactical map
    const key = `${Math.min(p.idx, target.idx)}-${Math.max(p.idx, target.idx)}`;
    G.passLinks[key] = (G.passLinks[key] || 0) + 1;
  }
  G.stats.passes[p.team]++; p.ev.passes++;
  G.lastPasser = p; G.lastPassT = G.matchT;
  kickBall(p, tx, ty, clamp(d * 2.1, 300, 640) * (0.92 + (p.attrs.PAS - 60) * 0.003), through ? 'through' : 'pass');
  if (through) say(`${p.name} slides it through for ${target.name}!`);
}
function doShoot(p, power) {
  const gx = goalX(p.team);
  let tx = gx, ty = P.cy + rr(-GOAL_HALF + 12, GOAL_HALF - 12);
  if (p.team === 0 && Math.abs(G.aim.x - gx) < 260) { tx = gx; ty = clamp(G.aim.y, P.cy - GOAL_HALF - 26, P.cy + GOAL_HALF + 26); }
  const spread = (1 - power) * 26 + (power > 0.92 ? 34 : 0);
  ty += rr(-spread, spread);
  G.stats.shots[p.team]++; p.ev.shots++;
  const dGoal = Math.hypot(gx - p.x, P.cy - p.y);
  const xg = clamp(0.62 * Math.exp(-dGoal / 330) * (1 - Math.abs(p.y - P.cy) / 620), 0.02, 0.78);
  G.stats.xg[p.team] += xg;
  G.mom += (p.team === 0 ? 1 : -1) * (0.25 + xg * 1.5);
  if (Math.abs(ty - P.cy) < GOAL_HALF) G.stats.onTarget[p.team]++;
  kickBall(p, tx, ty, (520 + power * 460) * (0.94 + (p.attrs.SHO - 65) * 0.003), 'shot');
  say(`${p.name} lets fly${power > 0.8 ? ' — a thunderbolt' : ''}!`);
}
function doTackle(p) {
  if (p.cool > 0) return;
  p.cool = 0.85; p.lunge = 0.28;
  const carrier = ball.owner;
  sfx.tackle();
  if (!carrier || carrier.team === p.team) return;
  const d = dist(p, carrier);
  const base = (p.team === 0 ? 0.62 : DIFFS[G.diff].tackle) + (p.attrs.DEF - 65) * 0.002;
  if (d < 46 && rng() < base + (46 - d) / 160) {
    ball.owner = p; ball.lastTouch = p.team; ball.receiver = null;
    G.stats.tackles[p.team]++; p.ev.tackles++;
    if (p.team === 0) G.controlled = p;
    say(`${p.name} wins it cleanly for ${TEAMS[p.team].name}.`);
  } else if (d < 40 && rng() < 0.34) {
    G.stats.fouls[p.team]++; sfx.whistle(1);
    // v4 discipline: bookings, second yellow = red, and the victim may limp
    let cardNote = '';
    if (p.role !== 'GK' && rng() < 0.55) {
      p.yellow++;
      if (p.yellow >= 2) {
        p.sentOff = true; cardNote = ` Second yellow — ${p.name} is OFF! ${TEAMS[p.team].name} down to ${teamPlayers(p.team).filter((q) => !q.sentOff).length} men.`;
        p.x = P.cx + (p.team === 0 ? -70 : 70); p.y = P.b + 26; p.vx = p.vy = 0;
        if (G.controlled === p) switchControlled(true);
      } else cardNote = ` Yellow card for ${p.name} — one more and he's off.`;
    }
    if (rng() < 0.3 && carrier.role !== 'GK') {
      carrier.injured = 1;
      cardNote += ` ${carrier.name} is limping — physio on, he needs a sub (B).`;
    }
    say(`Foul by ${p.name} — free kick to ${TEAMS[carrier.team].name}.${cardNote}`);
    setPiece('free-kick', carrier.team, carrier.x, carrier.y, `Free kick · ${TEAMS[carrier.team].name}`);
  }
}
function switchControlled(silent) {
  const mates = teamPlayers(0).filter((p) => p.role !== 'GK' && !p.sentOff);
  const sorted = mates.sort((a, b) => dist(a, ball) - dist(b, ball));
  G.controlled = sorted[0] === G.controlled && sorted[1] ? sorted[1] : sorted[0];
  if (!silent) say(`You take control of ${G.controlled.name}.`);
}

// ---------- simulation ----------
const keys = new Set();
function inputVec() {
  let x = 0, y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const l = len(x, y);
  return x || y ? { x: x / l, y: y / l } : { x: 0, y: 0 };
}
function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = (dx / d) * s; p.vy = (dy / d) * s;
  if (Math.abs(dx) > 6) p.face = dx > 0 ? 1 : -1;
}
function aiThink(p) {
  const diff = DIFFS[G.diff];
  const carrier = ball.owner;
  const myBall = carrier && carrier.team === p.team;
  const oppBall = carrier && carrier.team !== p.team;
  const a = anchor(p.team, p.idx);
  const shift = (ball.x - P.cx) * 0.34;
  let tx = a.x + shift, ty = a.y + (ball.y - P.cy) * 0.18;
  if (p.role === 'GK') {
    tx = ownGoalX(p.team) + (p.team === 0 ? 34 : -34) + clamp((ball.x - P.cx) * 0.05, -16, 16);
    ty = P.cy + clamp((ball.y - P.cy) * 0.55, -GOAL_HALF + 8, GOAL_HALF - 8);
    if (carrier === p) { // distribute
      p.think = 0.9;
      if (rng() < 0.8) doPass(p, false);
      return { tx, ty, speed: 150 };
    }
    return { tx, ty, speed: 240 * diff.react };
  }
  if (carrier === p) {
    // dribble toward goal, veer from nearest opponent
    const gx = goalX(p.team);
    const near = teamPlayers(1 - p.team).filter((o) => o.role !== 'GK').sort((m, n) => dist(m, p) - dist(n, p))[0];
    ty = p.y + clamp(P.cy - p.y, -60, 60) * 0.4;
    if (near && dist(near, p) < 95) ty += (p.y < near.y ? -120 : 120);
    tx = gx;
    const distGoal = Math.abs(gx - p.x);
    if (distGoal < 300 && rng() < 0.75) { doShoot(p, rr(0.55, 0.95)); p.think = 0.6; }
    else if (near && dist(near, p) < 78 && rng() < 0.72) { doPass(p, rng() < 0.3); p.think = 0.5; }
    return { tx, ty: clamp(ty, P.y + 30, P.b - 30), speed: 218 * diff.aiSpeed };
  }
  if (ball.receiver === p) return { tx: ball.x + ball.vx * 0.22, ty: ball.y + ball.vy * 0.22, speed: 252 * diff.aiSpeed };
  if (!carrier) { // chase loose ball if closest on team
    const mates = teamPlayers(p.team).filter((m) => m.role !== 'GK' && !m.sentOff);
    const closest = mates.sort((m, n) => dist(m, ball) - dist(n, ball))[0];
    if (closest === p && !(p.team === 0 && p === G.controlled)) return { tx: ball.x, ty: ball.y, speed: 250 * diff.aiSpeed };
  }
  if (oppBall) {
    const mates = teamPlayers(p.team).filter((m) => m.role !== 'GK' && !m.sentOff);
    const sorted = mates.sort((m, n) => dist(m, carrier) - dist(n, carrier));
    if (sorted[0] === p) { // press
      if (dist(p, carrier) < 44 && p.cool <= 0 && rng() < diff.react) doTackle(p);
      return { tx: carrier.x, ty: carrier.y, speed: 244 * diff.aiSpeed };
    }
    if (sorted[1] === p) { tx = (carrier.x + a.x) / 2; ty = (carrier.y + a.y) / 2; }
  }
  if (myBall) { // make a run / spread — v3 formation bends how high we push
    const dir = p.team === 0 ? 1 : -1;
    const atk = (p.team === 0 ? FORMATIONS[G.formation] : FORMATIONS[OPP_FORMATION[G.stage]]).atk;
    tx = a.x + shift + dir * ((p.role === 'FW' ? 120 : 62) + atk);
    ty = a.y + (p.idx % 2 ? -46 : 46);
  }
  return { tx: clamp(tx, P.x + 18, P.r - 18), ty: clamp(ty, P.y + 22, P.b - 22), speed: (p.team === 0 ? 205 : 222 * diff.aiSpeed) };
}
function updatePlayer(p, dt) {
  if (p.sentOff) { p.vx = p.vy = 0; return; } // v4: watching from the tunnel
  if (G.phase === 'setpiece' && G.setRoutine === 'pick' && p === ball.owner) { p.vx = p.vy = 0; return; } // designer: taker waits
  p.cool = Math.max(0, p.cool - dt);
  p.lunge = Math.max(0, p.lunge - dt);
  p.dive = Math.max(0, p.dive - dt);
  p.celebrate = Math.max(0, p.celebrate - dt);
  const isHuman = p.team === 0 && p === G.controlled && (G.phase === 'play' || G.phase === 'training');
  if (isHuman) {
    const v = inputVec();
    const sprint = (keys.has('shift')) && p.stamina > 0.02 && (v.x || v.y);
    // v3 fatigue + morale bend top speed
    const speed = (sprint ? 322 : 232) * (1 - p.fatigue * 0.24) * (1 + G.morale * 0.05)
      * (0.93 + (p.attrs.PAC - 65) * 0.0028) * (p.injured ? 0.68 : 1); // v4 PAC + injury limp
    p.vx = v.x * speed; p.vy = v.y * speed;
    if (v.x) p.face = v.x > 0 ? 1 : -1;
    p.stamina = clamp(p.stamina + (sprint ? -dt * 0.34 : dt * 0.16), 0, 1);
    if (ball.owner === p && G.charging) { p.vx *= 0.35; p.vy *= 0.35; }
  } else if (G.phase === 'play' || G.phase === 'setpiece') {
    p.think -= dt;
    if (p.think <= 0 || ball.receiver === p || ball.owner === p) {
      const plan = aiThink(p);
      p.tx = plan.tx; p.ty = plan.ty; p.planSpeed = plan.speed;
      p.think = rr(0.22, 0.5) / DIFFS[G.diff].react;
    }
    const tired = (1 - p.fatigue * 0.22) * (p.team === 0 ? 1 + G.morale * 0.04 : 1)
      * (0.94 + (p.attrs.PAC - 65) * 0.0022) * (p.injured ? 0.7 : 1);
    moveToward(p, p.tx, p.ty, (p.planSpeed || 200) * tired, dt);
    p.stamina = clamp(p.stamina + dt * 0.1, 0, 1);
  } else { p.vx *= 0.86; p.vy *= 0.86; }
  if (G.phase === 'play') { // v3 fatigue accrues with distance covered
    const spd = Math.hypot(p.vx, p.vy);
    p.fatigue = clamp(p.fatigue + dt * (spd > 240 ? 0.016 : spd > 90 ? 0.0075 : -0.004), 0, 1);
  }
  p.x = clamp(p.x + p.vx * dt, P.x - 22, P.r + 22);
  p.y = clamp(p.y + p.vy * dt, P.y - 16, P.b + 16);
  const sp = Math.hypot(p.vx, p.vy);
  p.run += dt * (2 + sp / 26);
  p.moving = sp;
}
function updateBall(dt) {
  const carrier = ball.owner;
  if (carrier) {
    G.stats.poss[carrier.team] += dt;
    const lead = 17 + Math.hypot(carrier.vx, carrier.vy) * 0.045;
    const dirx = carrier.vx ? carrier.vx / len(carrier.vx, carrier.vy) : carrier.face;
    const diry = carrier.vx || carrier.vy ? carrier.vy / len(carrier.vx, carrier.vy) : 0;
    ball.x += ((carrier.x + dirx * lead) - ball.x) * Math.min(1, dt * 16);
    ball.y += ((carrier.y + 12 + diry * lead * 0.7) - ball.y) * Math.min(1, dt * 16);
    ball.vx = carrier.vx; ball.vy = carrier.vy;
    ball.spin += Math.hypot(carrier.vx, carrier.vy) * dt * 0.05;
    return;
  }
  ball.looseT += dt;
  const fric = G.weather === 1 ? 0.3 : G.weather === 2 ? 0.72 : 0.42; // rain skids, snow holds up
  const damp = Math.exp(-fric * dt * 2.2);
  ball.vx *= damp; ball.vy *= damp;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.045;
  const speed = Math.hypot(ball.vx, ball.vy);
  // goalkeepers: dive at shots
  for (const gk of G.players.filter((p) => p.role === 'GK')) {
    const gx = ownGoalX(gk.team);
    const headingIn = gk.team === 0 ? ball.vx < -160 : ball.vx > 160;
    if (headingIn && Math.abs(ball.x - gx) < 190 && Math.abs(ball.y - P.cy) < GOAL_HALF + 30 && gk.dive <= 0) {
      gk.dive = 0.55; gk.diveDir = ball.y >= gk.y ? 1 : -1;
      const reach = DIFFS[G.diff].gk * (gk.team === 0 ? 1.12 : 1);
      if (Math.abs(ball.y - gk.y) < 74 * reach + 16 && rng() < (G.phase === 'training' ? 0.22 : 0.82)) { // drill keeper goes easy
        G.stats.saves[gk.team]++; gk.ev.saves++;
        ball.vx = -ball.vx * 0.42; ball.vy = (ball.y - P.cy) * 3.4 + rr(-90, 90);
        ball.shotBy = null; ball.lastTouch = gk.team;
        say(`What a stop by ${gk.name}! Strong wrists, pushed away!`);
        sfx.cheer();
        return;
      }
    }
    if (speed < 260 && dist(gk, ball) < 30 && Math.abs(ball.x - gx) < 170) {
      ball.owner = gk; ball.receiver = null; ball.shotBy = null; ball.lastTouch = gk.team;
      gk.think = 0.8;
      say(`${gk.name} gathers it safely.`);
      return;
    }
  }
  // posts
  for (const gx of [P.x, P.r]) for (const py of [P.cy - GOAL_HALF, P.cy + GOAL_HALF]) {
    if (Math.hypot(ball.x - gx, ball.y - py) < 10 && speed > 120) {
      ball.vx = -ball.vx * 0.62; ball.vy = (ball.y - py) * 6; sfx.post();
      say('Off the woodwork! So close!');
    }
  }
  // goals
  if (ball.x < P.x - 8 || ball.x > P.r + 8) {
    if (Math.abs(ball.y - P.cy) < GOAL_HALF) {
      const team = ball.x > P.r ? 0 : 1;
      if (G.phase === 'play') goalScored(team, ball.shotBy && ball.shotBy.team === team ? ball.shotBy : null);
      return;
    }
    if (G.phase !== 'play') return;
    // behind the goal line: corner or goal kick
    const defending = ball.x > P.r ? 1 : 0;
    if (ball.lastTouch === defending) {
      G.stats.corners[1 - defending]++;
      setPiece('corner', 1 - defending, ball.x > P.r ? P.r - 16 : P.x + 16, ball.y < P.cy ? P.y + 16 : P.b - 16,
        `Corner kick · ${TEAMS[1 - defending].name}`);
    } else {
      setPiece('goal-kick', defending, ownGoalX(defending) + (defending === 0 ? 66 : -66), P.cy,
        `Goal kick · ${TEAMS[defending].name}`);
    }
    return;
  }
  if (ball.y < P.y - 6 || ball.y > P.b + 6) {
    if (G.phase !== 'play') return;
    const team = 1 - ball.lastTouch;
    setPiece('throw-in', team, ball.x, ball.y < P.cy ? P.y + 16 : P.b - 16, `Throw-in · ${TEAMS[team].name}`);
    return;
  }
  // pickup
  if (ball.looseT > 0.12) {
    for (const p of G.players) {
      if (p.role === 'GK' || p.sentOff) continue;
      if (G.phase === 'training' && p !== G.controlled) continue; // drill cones don't steal the ball
      const reach = ball.receiver === p ? 30 : 21;
      if (dist(p, ball) < reach && (speed < 430 || ball.receiver === p)) {
        ball.owner = p; ball.receiver = null; ball.lastTouch = p.team; p.ev.touches++;
        if (ball.shotBy && ball.shotBy.team !== p.team) say(`${p.name} blocks it!`);
        ball.shotBy = null;
        if (p.team === 0) G.controlled = p;
        break;
      }
    }
  }
}
function update(dt) {
  G.t += dt;
  G.tickerX += dt * 62;
  G.crowdJump = Math.max(0, G.crowdJump - dt);
  G.shake = Math.max(0, G.shake - dt * 14);
  for (const c of G.confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.vy += 26 * dt; }
  G.confetti = G.confetti.filter((c) => c.y < H + 20);
  for (const t of G.toasts) t.t -= dt;
  G.toasts = G.toasts.filter((t) => t.t > 0);
  if (G.subBoard) { G.subBoard.t -= dt; if (G.subBoard.t <= 0) G.subBoard = null; }
  if (G.bannerT > 0 && G.phase === 'play') G.bannerT -= dt; // tactics / second-half banners
  if (G.frozen) return;
  if (G.phase === 'training') {
    updateTraining(dt);
    for (const p of G.players) updatePlayer(p, dt);
    updateBall(dt);
    return;
  }
  if (G.phase === 'shootout') updateShootout(dt);
  if (G.phase === 'play') {
    G.mom *= Math.exp(-dt * 0.14);
    G.momT += dt;
    if (G.momT > 1.1) { G.momT = 0; G.momentum.push(clamp(G.mom, -2.4, 2.4)); if (G.momentum.length > 110) G.momentum.shift(); }
    G.heatT += dt; // v4 heatmap: where the ball carrier lives
    if (G.heatT > 0.12 && ball.owner) {
      G.heatT = 0;
      const hx = clamp(Math.floor((ball.owner.x - P.x) / P.w * 16), 0, 15);
      const hy = clamp(Math.floor((ball.owner.y - P.y) / P.h * 8), 0, 7);
      G.heat[hy * 16 + hx] = Math.min(24, G.heat[hy * 16 + hx] + 1);
    }
    if (!ball.owner) { G.trail.push({ x: ball.x, y: ball.y }); if (G.trail.length > 110) G.trail.shift(); }
    else if (G.trail.length > 26) G.trail.splice(0, G.trail.length - 26);
    const prevT = G.matchT;
    G.matchT += dt;
    // v3 half-time: only on a real 45:00 crossing (debug clock jumps skip it)
    if (!G.halftimeDone && prevT < MATCH_SECONDS / 2 && G.matchT >= MATCH_SECONDS / 2 && G.matchT < MATCH_SECONDS / 2 + 2) {
      G.matchT = MATCH_SECONDS / 2; startHalftime(); return;
    }
    if (G.matchT >= MATCH_SECONDS) { G.matchT = MATCH_SECONDS; endMatch(); return; }
    if (G.charging && ball.owner === G.controlled) G.charge = clamp(G.charge + dt * 1.5, 0, 1);
    // auto-switch hint: controlled follows carrier
    if (ball.owner && ball.owner.team === 0) G.controlled = ball.owner;
  }
  if (G.phase === 'goal') {
    G.bannerT -= dt;
    if (G.lastScorer) for (const p of teamPlayers(G.lastScorer.team)) { // v4 celebration pile-in
      if (p !== G.lastScorer && !p.sentOff && p.role !== 'GK') moveToward(p, G.lastScorer.x + (p.idx - 3) * 26, G.lastScorer.y + 34, 150, dt);
    }
    if (G.bannerT <= 0) { resetPositions(1 - (G.lastScorer ? G.lastScorer.team : 0)); G.phase = 'play'; sfx.whistle(1); say('Back to the centre circle we go.'); }
  }
  if (G.phase === 'setpiece') {
    G.setT -= dt; G.bannerT = Math.max(0, G.bannerT - dt);
    if (G.setT <= 0) {
      if (G.setRoutine === 'pick') { executeRoutine(2); return; } // designer timed out: go short
      G.phase = 'play'; sfx.whistle(1);
      const taker = ball.owner;
      if (taker && taker.team === 1) { if (G.setpiece.kind === 'corner') doPass(taker, false); }
      if (taker && taker.team === 0 && taker.role === 'GK') doPass(taker, false);
    }
  }
  for (const p of G.players) updatePlayer(p, dt);
  if (G.phase === 'play' || G.phase === 'goal') updateBall(dt);
  // pass target highlight for the human carrier
  G.passTarget = null;
  if (ball.owner === G.controlled && G.phase === 'play') {
    const mates = teamPlayers(0).filter((m) => m !== G.controlled && m.role !== 'GK' && !m.sentOff);
    G.passTarget = mates.sort((a, b) => dist(a, G.aim) - dist(b, G.aim))[0] || null;
  }
}

// ---------- rendering ----------
const crowdRng = mulberry32(4242);
const CROWD = [];
for (let row = 0; row < 6; row++) for (let i = 0; i < 205; i++) {
  CROWD.push({ x: 10 + i * 6.25 + crowdRng() * 3, y: 15 + row * 12.4 + crowdRng() * 3.6, c: ['#ffd166', '#0e7c86', '#f2a007', '#e8e8f0', '#ef476f', '#8ecae6', '#cdb4db'][Math.floor(crowdRng() * 7)], ph: crowdRng() * 6.28 });
}
const GRASS_NOISE = [];
for (let i = 0; i < 900; i++) GRASS_NOISE.push({ x: P.x + crowdRng() * P.w, y: P.y + crowdRng() * P.h, a: crowdRng() * 0.16 });
function rr2(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function drawStadium() {
  const sky = ctx.createLinearGradient(0, 0, 0, 130);
  if (G.kickoff === 'dusk') { sky.addColorStop(0, '#2b1a4d'); sky.addColorStop(0.6, '#7c2d52'); sky.addColorStop(1, '#e07a3f'); }
  else { sky.addColorStop(0, '#0a1230'); sky.addColorStop(1, '#1b2a52'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 132);
  // three seating tiers with gangways, under a roof truss with flags
  const tiers = ['#1d2745', '#232c47', '#2a3556'];
  tiers.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, 8 + i * 27, W, 27); });
  ctx.fillStyle = 'rgba(8,12,26,0.85)';
  for (let i = 0; i < 9; i++) ctx.fillRect(70 + i * 142, 8, 13, 82); // gangway stairs
  const waveX = ((G.t * 210) % (W + 320)) - 160; // v4 Mexican wave sweeping the stands
  for (const c of CROWD) {
    const inWave = Math.abs(c.x - waveX) < 64;
    const jump = (G.crowdJump > 0 ? Math.abs(Math.sin(G.t * 9 + c.ph)) * 5 : Math.sin(G.t * 1.6 + c.ph) * 0.8)
      + (inWave ? 6.5 * (1 - Math.abs(c.x - waveX) / 64) : 0);
    ctx.fillStyle = c.c;
    ctx.beginPath(); ctx.arc(c.x, c.y - jump, 2.6, 0, 6.29); ctx.fill();
    ctx.fillRect(c.x - 2.4, c.y - jump + 2.4, 4.8, 4.6);
  }
  // v3 tifo: card mosaic stripes in both ends + hanging club banners
  for (let i = 0; i < 34; i++) for (let j = 0; j < 3; j++) {
    const wave = Math.sin(G.t * 3 + i * 0.5 + j) * 1.6;
    ctx.fillStyle = (i + j) % 2 ? TEAMS[0].kit : '#ffd166';
    ctx.fillRect(14 + i * 12.4, 70 + j * 7.4 + wave, 10.6, 6.2);
    ctx.fillStyle = (i + j) % 2 ? TEAMS[1].kit : '#f4f4f8';
    ctx.fillRect(848 + i * 12.4, 70 + j * 7.4 - wave, 10.6, 6.2);
  }
  for (const [bx, team] of [[446, 0], [806, 1]]) {
    const sway = Math.sin(G.t * 2.2 + bx) * 3;
    ctx.fillStyle = TEAMS[team].kit;
    ctx.beginPath(); ctx.moveTo(bx, 8); ctx.lineTo(bx + 28, 8);
    ctx.quadraticCurveTo(bx + 30 + sway, 52, bx + 24 + sway, 88);
    ctx.lineTo(bx + 14 + sway, 80); ctx.lineTo(bx + 4 + sway, 88);
    ctx.quadraticCurveTo(bx - 2 + sway, 52, bx, 8); ctx.fill();
    ctx.fillStyle = TEAMS[team].trim; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    TEAMS[team].short.split('').forEach((ch, i) => ctx.fillText(ch, bx + 14 + sway * (i / 3), 34 + i * 20));
  }
  ctx.strokeStyle = 'rgba(120,140,190,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(W, 6); ctx.stroke();
  for (let i = 0; i < 24; i++) { ctx.beginPath(); ctx.moveTo(i * 56, 6); ctx.lineTo(i * 56 + 28, -8); ctx.stroke(); }
  for (let i = 0; i < 11; i++) { // waving flags along the roof
    const fx = 96 + i * 108, wave = Math.sin(G.t * 5 + i * 1.3) * 3;
    ctx.strokeStyle = '#8fa3cc'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, 14); ctx.lineTo(fx, -2); ctx.stroke();
    ctx.fillStyle = i % 2 ? TEAMS[1].kit : TEAMS[0].kit;
    ctx.beginPath(); ctx.moveTo(fx, -2); ctx.quadraticCurveTo(fx + 13, -4 + wave, fx + 26, 1 + wave);
    ctx.quadraticCurveTo(fx + 13, 5 + wave, fx, 8); ctx.closePath(); ctx.fill();
  }
  // club banners either side of the big screen
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,59,76,0.94)'; rr2(150, 36, 288, 32, 4); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; rr2(150, 36, 288, 32, 4); ctx.stroke();
  ctx.fillStyle = '#e8f6f7'; ctx.fillText(`HARBORLIGHT · ${TEAMS[0].slogan}`, 294, 58);
  ctx.fillStyle = 'rgba(20,20,28,0.94)'; rr2(842, 36, 288, 32, 4); ctx.fill();
  ctx.strokeStyle = TEAMS[1].kit; rr2(842, 36, 288, 32, 4); ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.fillText(`${TEAMS[1].name.toUpperCase()} · ${TEAMS[1].slogan}`, 986, 58);
  // stadium big screen: stage, score, clock
  ctx.fillStyle = '#05080f'; rr2(478, 14, 324, 68, 7); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2; rr2(478, 14, 324, 68, 7); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(`FLOODLIGHT CUP · ${STAGES[G.stage]}`, P.cx, 36);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].short} ${G.score[0]}–${G.score[1]} ${TEAMS[1].short}   ${G.phase === 'shootout' ? 'PENS' : clockText()}`, P.cx, 64);
  ctx.fillStyle = 'rgba(255,209,102,0.85)'; ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.fillText(`🏟 STADIUM LV${G.stadium} ${STADIUM_LEVELS[G.stadium - 1].toUpperCase()} · ${G.kickoff === 'dusk' ? '🌇 DUSK KICKOFF' : '🌙 NIGHT'} · LEAGUE ${leaguePos('HAR')}${['ST', 'ND', 'RD'][leaguePos('HAR') - 1] || 'TH'}`, P.cx, 78);
  // v4 chant ribbon under the big screen, reacts to the match
  ctx.fillStyle = 'rgba(8,59,76,0.94)'; rr2(438, 84, 404, 13, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.lineWidth = 1; rr2(438, 84, 404, 13, 6); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(chantText(), P.cx, 94);
  // floodlight pylons + glow
  for (const fx of [58, 1222]) {
    ctx.strokeStyle = '#39466b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(fx, 96); ctx.lineTo(fx, 30); ctx.stroke();
    const glow = ctx.createRadialGradient(fx, 24, 4, fx, 24, 160);
    glow.addColorStop(0, 'rgba(255,244,200,0.5)'); glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(fx, 24, 160, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#101830'; rr2(fx - 26, 8, 52, 30, 4); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(fx - 18 + i * 12, 17 + r * 13, 4.4, 0, 6.29); ctx.fill(); }
    const cone = ctx.createLinearGradient(fx, 32, fx < 640 ? 480 : 800, 420);
    cone.addColorStop(0, 'rgba(255,244,200,0.10)'); cone.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(fx, 32); ctx.lineTo(fx < 640 ? 620 : 660, 600); ctx.lineTo(fx < 640 ? 60 : 1220, 600); ctx.closePath(); ctx.fill();
  }
  if (G.stadium >= 3) { // v4 rotating light-show beams from both pylons
    for (const fx of [58, 1222]) for (let i = 0; i < 3; i++) {
      const ang = Math.sin(G.t * 0.9 + i * 2.1 + (fx > 640 ? 1.4 : 0)) * 0.55 + (fx < 640 ? 0.5 : Math.PI - 0.5);
      const grad = ctx.createLinearGradient(fx, 24, fx + Math.cos(ang) * 560, 24 + Math.sin(ang) * 560);
      grad.addColorStop(0, ['rgba(255,209,102,0.20)', 'rgba(142,202,230,0.18)', 'rgba(239,71,111,0.16)'][i]);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(fx, 24);
      ctx.lineTo(fx + Math.cos(ang - 0.045) * 620, 24 + Math.sin(ang - 0.045) * 620);
      ctx.lineTo(fx + Math.cos(ang + 0.045) * 620, 24 + Math.sin(ang + 0.045) * 620);
      ctx.closePath(); ctx.fill();
    }
  }
  drawBoards(96); drawBoards(592);
  ctx.fillStyle = '#0d1526'; ctx.fillRect(0, 628, W, H - 628);
}
function drawDugoutAndPhotographers() {
  // v3 dugout: manager + bench waiting their turn, over the near boards
  const dx = 330, dy = 580;
  ctx.fillStyle = 'rgba(8,20,34,0.94)'; rr2(dx, dy, 252, 38, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 1.4; rr2(dx, dy, 252, 38, 7); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`DUGOUT · SUBS LEFT ${G.subsLeft} · B TO CHANGE`, dx + 10, dy + 13);
  // manager standing, arms folded
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(dx + 22, dy + 24, 5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1c2438'; rr2(dx + 15, dy + 28, 14, 10, 3); ctx.fill();
  G.bench.forEach((b, i) => {
    const bx = dx + 52 + i * (G.bench.length > 3 ? 54 : 62);
    ctx.fillStyle = SKINS[(i + 2) % SKINS.length]; ctx.beginPath(); ctx.arc(bx, dy + 24, 5.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = TEAMS[0].kit; rr2(bx - 8, dy + 28, 16, 10, 3); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${b.num} ${b.name.split(' ')[1]}`, bx + 12, dy + 34);
  });
  if (!G.bench.length) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '600 10px system-ui, sans-serif'; ctx.fillText('bench empty — all changes made', dx + 140, dy + 33); }
  // v3 pitch-side photographers with flashbulbs behind both goals
  for (let i = 0; i < 9; i++) {
    const px = i < 4 ? 26 + i * 22 : 1152 + (i - 4) * 22;
    const py = 596 + (i % 2) * 12;
    ctx.fillStyle = '#141a2c'; ctx.beginPath(); ctx.arc(px, py, 5, 0, 6.29); ctx.fill();
    rr2(px - 6, py + 4, 12, 11, 3); ctx.fill();
    ctx.fillStyle = '#2c3757'; ctx.fillRect(px + (px < 640 ? 4 : -12), py - 2, 9, 6); // long lens
    const flash = Math.sin(G.t * 7 + i * 2.39) > 0.93 || (G.crowdJump > 0 && Math.sin(G.t * 13 + i * 1.7) > 0.55);
    if (flash) {
      ctx.fillStyle = 'rgba(255,252,220,0.95)';
      ctx.beginPath(); ctx.arc(px + (px < 640 ? 15 : -15), py, 4.6, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,190,0.8)'; ctx.lineWidth = 1.4;
      for (let r = 0; r < 4; r++) { const a = r * 1.57 + i; ctx.beginPath(); ctx.moveTo(px + (px < 640 ? 15 : -15), py); ctx.lineTo(px + (px < 640 ? 15 : -15) + Math.cos(a) * 11, py + Math.sin(a) * 11); ctx.stroke(); }
    }
  }
}
function drawBoards(y) { // rotating fictional sponsors, LED sweep
  const n = 8, bw = W / n, off = Math.floor(G.t / 5) % ADS.length;
  for (let i = 0; i < n; i++) {
    const ad = ADS[(i + off) % ADS.length];
    ctx.fillStyle = ['#0e7c86', '#f2a007', '#ef476f', '#1b2a52', '#6d28d9', '#c1272d'][(i + off) % 6];
    ctx.fillRect(i * bw + 1, y, bw - 2, 30);
    ctx.fillStyle = (i + off) % 6 === 1 ? '#1c1c22' : '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ad, i * bw + bw / 2, y + 20);
  }
  const sweep = ((G.t * 260) % (W + 300)) - 150;
  const grad = ctx.createLinearGradient(sweep - 90, 0, sweep + 90, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.16)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, y, W, 30);
}
function drawPitch() {
  // surround apron
  ctx.fillStyle = '#14532d'; ctx.fillRect(0, 126, W, 472);
  const stripes = 14, sw = P.w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#1e7a3c' : '#238a44';
    ctx.fillRect(P.x + i * sw, P.y, sw + 1, P.h);
  }
  for (let j = 0; j < 6; j++) for (let i = 0; i < stripes; i++) { // checker mow
    if ((i + j) % 2) { ctx.fillStyle = 'rgba(255,255,235,0.05)'; ctx.fillRect(P.x + i * sw, P.y + j * P.h / 6, sw + 1, P.h / 6 + 1); }
  }
  ctx.fillStyle = 'rgba(122,92,44,0.16)'; // worn goalmouths
  for (const gx of [P.x + 26, P.r - 26]) { ctx.beginPath(); ctx.ellipse(gx, P.cy, 44, 66, 0, 0, 6.29); ctx.fill(); }
  if (G.weather === 2) { // snow settling on the pitch
    ctx.fillStyle = 'rgba(240,248,255,0.20)'; ctx.fillRect(P.x, P.y, P.w, P.h);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.ellipse(P.x + (i * 173) % P.w, P.y + (i * 97) % P.h, 34 + (i % 5) * 9, 11, 0, 0, 6.29); ctx.fill(); }
  }
  // mowing sheen + worn centre
  const sheen = ctx.createRadialGradient(P.cx, P.cy, 60, P.cx, P.cy, 720);
  sheen.addColorStop(0, 'rgba(255,255,220,0.13)'); sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen; ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.fillStyle = 'rgba(120,90,40,0.10)';
  ctx.beginPath(); ctx.ellipse(P.cx, P.cy, 90, 52, 0, 0, 6.29); ctx.fill();
  for (const n of GRASS_NOISE) { ctx.fillStyle = `rgba(0,40,10,${n.a})`; ctx.fillRect(n.x, n.y, 3, 2); }
  // markings
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 2.4;
  ctx.strokeRect(P.x, P.y, P.w, P.h);
  ctx.beginPath(); ctx.moveTo(P.cx, P.y); ctx.lineTo(P.cx, P.b); ctx.stroke();
  ctx.beginPath(); ctx.arc(P.cx, P.cy, 74, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(P.cx, P.cy, 3.4, 0, 6.29); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? P.x : P.r, dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? gx : gx - 148, P.cy - 128, 148, 256); // penalty box
    ctx.strokeRect(side === 0 ? gx : gx - 58, P.cy - 66, 58, 132); // six-yard
    ctx.beginPath(); ctx.arc(gx + dir * 104, P.cy, 3.4, 0, 6.29); ctx.fill(); // spot
    ctx.beginPath(); ctx.arc(gx + dir * 104, P.cy, 62, side === 0 ? -0.95 : Math.PI - 0.95, side === 0 ? 0.95 : Math.PI + 0.95); ctx.stroke();
    drawGoal(gx, dir);
  }
  for (const [cx, cy, a0] of [[P.x, P.y, 0], [P.r, P.y, Math.PI / 2], [P.r, P.b, Math.PI], [P.x, P.b, -Math.PI / 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 13, a0, a0 + Math.PI / 2); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 20); ctx.stroke();
    ctx.fillStyle = '#ef476f';
    ctx.beginPath(); ctx.moveTo(cx, cy - 20); ctx.lineTo(cx + 11, cy - 16); ctx.lineTo(cx, cy - 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 2.4;
  }
  if (G.weather === 1) { // rain streaks
    ctx.strokeStyle = 'rgba(180,210,255,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const x = (i * 97 + G.t * 340) % W, y = (i * 61 + G.t * 540) % 640;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
  }
  if (G.stadium >= 2) { // v4 LED ring chasing around the pitch apron
    ctx.strokeStyle = 'rgba(14,124,134,0.9)'; ctx.lineWidth = 3;
    ctx.strokeRect(P.x - 12, P.y - 12, P.w + 24, P.h + 24);
    for (let i = 0; i < 72; i++) {
      const per = (i / 72 + G.t * 0.045) % 1;
      const side = Math.floor(per * 4), f = per * 4 - side;
      const lx = side === 0 ? P.x - 12 + f * (P.w + 24) : side === 1 ? P.r + 12 : side === 2 ? P.r + 12 - f * (P.w + 24) : P.x - 12;
      const ly = side === 0 ? P.y - 12 : side === 1 ? P.y - 12 + f * (P.h + 24) : side === 2 ? P.b + 12 : P.b + 12 - f * (P.h + 24);
      ctx.fillStyle = ['#ffd166', '#7fd4dc', '#ef476f'][i % 3];
      ctx.beginPath(); ctx.arc(lx, ly, 2.6, 0, 6.29); ctx.fill();
    }
  }
  if (G.weather === 2) { // falling snow
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 170; i++) {
      const x = (i * 83 + G.t * 36 + Math.sin(G.t * 2 + i) * 14) % W, y = (i * 53 + G.t * 74) % 640;
      ctx.beginPath(); ctx.arc(x, y, 1.6 + (i % 3) * 0.8, 0, 6.29); ctx.fill();
    }
  }
}
function drawGoal(gx, dir) {
  const x0 = dir === 1 ? gx - GOAL_DEPTH : gx;
  ctx.fillStyle = 'rgba(240,248,255,0.20)';
  ctx.fillRect(x0, P.cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x0 + i * 6, P.cy - GOAL_HALF); ctx.lineTo(x0 + i * 6, P.cy + GOAL_HALF); ctx.stroke(); }
  for (let i = 1; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x0, P.cy - GOAL_HALF + i * 12); ctx.lineTo(x0 + GOAL_DEPTH, P.cy - GOAL_HALF + i * 12); ctx.stroke(); }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
  ctx.strokeRect(x0, P.cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
  ctx.fillStyle = '#fff';
  for (const py of [P.cy - GOAL_HALF, P.cy + GOAL_HALF]) { ctx.beginPath(); ctx.arc(gx, py, 4, 0, 6.29); ctx.fill(); }
}
function drawPlayer(p) {
  const T = TEAMS[p.team];
  const bob = p.moving > 12 ? Math.abs(Math.sin(p.run)) * 2.4 : Math.sin(G.t * 2 + p.idx) * 0.7;
  const celeb = p.celebrate > 0 ? Math.abs(Math.sin(G.t * 10)) * 9 : 0;
  const diveOff = p.dive > 0 ? (0.55 - p.dive) * 90 * p.diveDir : 0;
  const x = p.x, y = p.y + diveOff * 0.55;
  // shadows: contact shadow + two long floodlight shadows raking sideways
  ctx.fillStyle = 'rgba(0,20,8,0.20)';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + s * 26, p.y + 20, 30, 5.4, s * 0.16, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(x, p.y + 17, 13, 4.6, 0, 0, 6.29); ctx.fill();
  if (p === G.controlled && G.phase !== 'menu') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(x, p.y + 17, 17 + Math.sin(G.t * 6) * 1.6, 6.4, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(x, y - 50 - bob); ctx.lineTo(x - 6, y - 60 - bob); ctx.lineTo(x + 6, y - 60 - bob); ctx.fill();
  }
  if (G.passTarget === p) {
    ctx.strokeStyle = 'rgba(142,202,230,0.95)'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.ellipse(x, p.y + 17, 16, 6, 0, 0, 6.29); ctx.stroke(); ctx.setLineDash([]);
  }
  const f = p.face, legSwing = p.moving > 12 ? Math.sin(p.run) * 8 : 0;
  const hipY = y + 4 - bob - celeb, shY = y - 14 - bob - celeb;
  ctx.lineCap = 'round';
  // legs + socks + boots
  for (const s of [-1, 1]) {
    const fx = x + s * 4.6 + legSwing * s * f, fy = y + 16 - Math.max(0, legSwing * s) * 0.35 - celeb;
    ctx.strokeStyle = p.skin; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(x + s * 4, hipY + 4); ctx.lineTo(fx, fy - 6); ctx.stroke();
    ctx.strokeStyle = T.socks; ctx.lineWidth = 4.8;
    ctx.beginPath(); ctx.moveTo(fx, fy - 7); ctx.lineTo(fx, fy - 1); ctx.stroke();
    ctx.fillStyle = '#14141a'; ctx.fillRect(fx - 2 + (f > 0 ? 1 : -4), fy - 2.4, 7, 3.2);
  }
  // shorts
  ctx.fillStyle = T.shorts; rr2(x - 8.6, hipY - 3, 17.2, 10, 3); ctx.fill();
  // torso kit with sash/stripe + number
  ctx.fillStyle = T.kit; rr2(x - 9.4, shY, 18.8, 20, 5); ctx.fill();
  ctx.save(); rr2(x - 9.4, shY, 18.8, 20, 5); ctx.clip();
  ctx.fillStyle = T.kit2;
  // v3 shirt patterns: hoop / sash / stripes / checker / halves per kit
  const pattern = T.pattern || 'hoop';
  if (pattern === 'hoop') ctx.fillRect(x - 9.4, shY + 7, 18.8, 5);
  else if (pattern === 'sash') { ctx.beginPath(); ctx.moveTo(x - 10, shY + 20); ctx.lineTo(x + 2, shY); ctx.lineTo(x + 10, shY); ctx.lineTo(x - 2, shY + 20); ctx.fill(); }
  else if (pattern === 'stripes') { for (let i = -1; i < 2; i++) ctx.fillRect(x + i * 8 - 2.2, shY, 4.4, 20); }
  else if (pattern === 'checker') { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if ((r + c) % 2) ctx.fillRect(x - 9.4 + c * 6.3, shY + r * 6.7, 6.3, 6.7); }
  else if (pattern === 'halves') ctx.fillRect(x, shY, 9.4, 20);
  ctx.restore();
  ctx.fillStyle = p.team === 0 && G.kit === 1 ? '#0e7c86' : p.team === 0 ? '#083b4c' : '#ffd166';
  ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(p.num), x, shY + 12.5);
  // arms
  const armSwing = p.celebrate > 0 ? -16 : (p.moving > 12 ? Math.sin(p.run) * 6 : 2);
  for (const s of [-1, 1]) {
    ctx.strokeStyle = T.kit; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x + s * 8.6, shY + 3);
    ctx.lineTo(x + s * 12.6, shY + 11 + (p.celebrate > 0 ? armSwing : armSwing * s * 0.6)); ctx.stroke();
    ctx.strokeStyle = p.skin; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x + s * 12.6, shY + 11 + (p.celebrate > 0 ? armSwing : armSwing * s * 0.6));
    ctx.lineTo(x + s * 13.6, shY + 16 + (p.celebrate > 0 ? armSwing - 4 : armSwing * s * 0.6)); ctx.stroke();
  }
  if (p.role === 'GK') { // gloves
    ctx.fillStyle = '#f4f4f8';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * 13.6, shY + 17, 3.8, 0, 6.29); ctx.fill(); }
  }
  // head + hair
  ctx.fillStyle = p.skin; ctx.beginPath(); ctx.arc(x + f * 1.2, shY - 7.4, 6.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(x + f * 0.6, shY - 9.6, 6.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (p.idx === 4) { ctx.fillStyle = '#ffd166'; ctx.fillRect(x + 8.2, shY + 6, 5.4, 4.6); } // captain's armband
  if (p === G.controlled || ball.owner === p) { // direction indicator at the feet
    ctx.fillStyle = p === G.controlled ? '#ffd166' : '#ffffff';
    ctx.beginPath(); ctx.moveTo(x + f * 21, p.y + 16); ctx.lineTo(x + f * 13, p.y + 11); ctx.lineTo(x + f * 13, p.y + 21); ctx.fill();
  }
  // surname tag on every player; carrier also shows live rating
  const surname = p.name.split(' ')[1] || p.name;
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  const tag = ball.owner === p ? `${p.num} ${surname} · ${rating(p).toFixed(1)}` : `${p.num} ${surname}`;
  const tw = ctx.measureText(tag).width + 10;
  ctx.fillStyle = ball.owner === p ? 'rgba(8,59,76,0.92)' : 'rgba(8,14,30,0.62)';
  rr2(x - tw / 2, y - 46 - bob - celeb, tw, 14, 7); ctx.fill();
  if (ball.owner === p) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.4; rr2(x - tw / 2, y - 46 - bob - celeb, tw, 14, 7); ctx.stroke(); }
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.fillText(tag, x, y - 35.5 - bob - celeb);
  if (p.yellow > 0 && !p.sentOff) { // v4 booking marker beside the tag
    ctx.fillStyle = '#ffd60a'; rr2(x + tw / 2 + 3, y - 46 - bob - celeb, 8, 12, 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; rr2(x + tw / 2 + 3, y - 46 - bob - celeb, 8, 12, 2); ctx.stroke();
  }
  if (p.injured) { // v4 physio cross: limping, needs a sub
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - tw / 2 - 9, y - 39 - bob - celeb, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.fillRect(x - tw / 2 - 11.4, y - 41 - bob - celeb, 4.8, 4);
    ctx.fillRect(x - tw / 2 - 10, y - 42.4 - bob - celeb, 2, 6.8);
  }
  if (p.team === 0 && p.fatigue > 0.12) { // v3 fatigue pip under the name tag
    ctx.fillStyle = 'rgba(8,14,30,0.65)'; rr2(x - 13, y - 31 - bob - celeb, 26, 4, 2); ctx.fill();
    ctx.fillStyle = p.fatigue > 0.65 ? '#ef476f' : p.fatigue > 0.4 ? '#f2a007' : '#7bd88a';
    rr2(x - 13, y - 31 - bob - celeb, 26 * (1 - p.fatigue), 4, 2); ctx.fill();
  }
}
function drawBall() {
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 6, 8.4, 3.2, 0, 0, 6.29); ctx.fill();
  const g = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, 9);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9ced6');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ball.x, ball.y, 8.2, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1c1c22';
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i / 5) * 6.283;
    ctx.beginPath(); ctx.arc(ball.x + Math.cos(a) * 4.8, ball.y + Math.sin(a) * 4.8, 2.1, 0, 6.29); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ball.x, ball.y, 2.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,20,30,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, 8.2, 0, 6.29); ctx.stroke();
}
function drawMinimap(x, y, w, h) {
  ctx.fillStyle = 'rgba(10,26,18,0.95)'; rr2(x, y, w, h, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.5)'; ctx.lineWidth = 1.2; rr2(x, y, w, h, 7); ctx.stroke();
  const mx = (px) => x + 8 + ((px - P.x) / P.w) * (w - 16);
  const my = (py) => y + 16 + ((py - P.y) / P.h) * (h - 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 8, y + 16, w - 16, h - 24);
  ctx.beginPath(); ctx.moveTo(x + w / 2, y + 16); ctx.lineTo(x + w / 2, y + h - 8); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + 16 + (h - 24) / 2, 11, 0, 6.29); ctx.stroke();
  ctx.strokeRect(x + 8, y + 16 + (h - 24) * 0.24, 22, (h - 24) * 0.52);
  ctx.strokeRect(x + w - 30, y + 16 + (h - 24) * 0.24, 22, (h - 24) * 0.52);
  // v4 heatmap under the dots: where the ball has lived
  const heatMax = Math.max(1, ...G.heat);
  for (let hy = 0; hy < 8; hy++) for (let hx = 0; hx < 16; hx++) {
    const v = G.heat[hy * 16 + hx] / heatMax;
    if (v < 0.08) continue;
    ctx.fillStyle = `rgba(239,71,111,${0.07 + v * 0.34})`;
    ctx.beginPath();
    ctx.ellipse(x + 8 + (hx + 0.5) * (w - 16) / 16, y + 16 + (hy + 0.5) * (h - 24) / 8, (w - 16) / 16 * 0.72, (h - 24) / 8 * 0.72, 0, 0, 6.29);
    ctx.fill();
  }
  // v4 pass network: Harborlight links, thicker = more passes
  for (const [key, n] of Object.entries(G.passLinks)) {
    const [ia, ib] = key.split('-').map(Number);
    const pa = teamPlayers(0)[ia], pb = teamPlayers(0)[ib];
    if (!pa || !pb || pa.sentOff || pb.sentOff) continue;
    ctx.strokeStyle = `rgba(127,212,220,${clamp(0.25 + n * 0.13, 0, 0.9)})`;
    ctx.lineWidth = clamp(0.8 + n * 0.55, 0, 4);
    ctx.beginPath(); ctx.moveTo(mx(pa.x), my(pa.y)); ctx.lineTo(mx(pb.x), my(pb.y)); ctx.stroke();
  }
  for (const pl of G.players) {
    if (pl.sentOff) continue;
    ctx.fillStyle = TEAMS[pl.team].kit;
    ctx.beginPath(); ctx.arc(mx(pl.x), my(pl.y), pl === G.controlled ? 4.4 : 3.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = pl === G.controlled ? '#ffd166' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx(ball.x), my(ball.y), 2.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`HEAT + PASS NETWORK · HAR ${FORMATIONS[G.formation].name} v ${TEAMS[1].short} ${FORMATIONS[OPP_FORMATION[G.stage]].name}`, x + 8, y + 12);
}
function drawMomentum(x, y, w, h) {
  ctx.fillStyle = 'rgba(20,30,58,0.95)'; rr2(x, y, w, h, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.5)'; ctx.lineWidth = 1.2; rr2(x, y, w, h, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('MATCH MOMENTUM', x + 8, y + 12);
  const st = G.stats;
  ctx.textAlign = 'right'; ctx.fillStyle = '#eef3ff'; ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.fillText(st ? `xG ${st.xg[0].toFixed(2)}–${st.xg[1].toFixed(2)} · Shots ${st.shots[0]}–${st.shots[1]}` : '', x + w - 8, y + 12);
  const gx = x + 8, gy = y + 18, gw = w - 16, gh = h - 38, mid = gy + gh / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(gx, mid); ctx.lineTo(gx + gw, mid); ctx.stroke();
  const data = G.momentum.length > 1 ? G.momentum : [0, 0];
  const px = (i) => gx + (i / Math.max(1, data.length - 1)) * gw;
  const py = (v) => mid - clamp(v, -2.4, 2.4) / 2.4 * (gh / 2 - 2);
  for (const [sign, col] of [[1, 'rgba(14,124,134,0.75)'], [-1, 'rgba(242,160,7,0.75)']]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(gx, mid);
    data.forEach((v, i) => ctx.lineTo(px(i), py(sign > 0 ? Math.max(0, v) : Math.min(0, v))));
    ctx.lineTo(gx + gw, mid); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath();
  data.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
  ctx.stroke();
  ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = '#7fd4dc'; ctx.fillText(TEAMS[0].short, gx, y + h - 5);
  ctx.fillStyle = TEAMS[1].kit; ctx.textAlign = 'right'; ctx.fillText(TEAMS[1].short, gx + gw, y + h - 5);
}
function drawHUD() {
  // scorebug — always on screen
  ctx.fillStyle = '#08101e'; rr2(18, 96, 392, 46, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 1.6; rr2(18, 96, 392, 46, 8); ctx.stroke();
  ctx.fillStyle = TEAMS[0].kit; ctx.fillRect(28, 108, 16, 22);
  ctx.fillStyle = TEAMS[1].kit; ctx.fillRect(196, 108, 16, 22);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`${TEAMS[0].short} ${G.score[0]}–${G.score[1]} ${TEAMS[1].short}`, 52, 128);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 21px ui-monospace, monospace';
  ctx.fillText(G.phase === 'shootout' ? 'PENS' : clockText(), 268, 128);
  ctx.font = 'bold 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillText(STAGES[G.stage], 340, 112);
  ctx.fillText(WEATHERS[G.weather].toUpperCase(), 340, 128);
  ctx.fillStyle = '#08101e'; rr2(1026, 96, 236, 46, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.6)'; rr2(1026, 96, 236, 46, 8); ctx.stroke();
  const poss = G.stats ? (G.stats.poss[0] + G.stats.poss[1] || 1) : 1;
  const possPct = G.stats ? Math.round((G.stats.poss[0] / poss) * 100) : 50;
  ctx.fillStyle = '#fff'; ctx.font = '600 12.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`Possession ${possPct}%–${100 - possPct}%`, 1040, 115);
  ctx.fillStyle = TEAMS[0].kit; ctx.fillRect(1040, 122, 208 * possPct / 100, 7);
  ctx.fillStyle = TEAMS[1].kit; ctx.fillRect(1040 + 208 * possPct / 100, 122, 208 * (100 - possPct) / 100, 7);
  // broadcast desk: controlled player | tactical map | momentum | commentary feed
  ctx.fillStyle = '#0d1526'; ctx.fillRect(0, 628, W, 92);
  const cp = G.controlled;
  if (cp) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14.5px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`#${cp.num} ${cp.name} · ${cp.role} · OVR ${ovrOf(cp.attrs, cp.role)} · ${rating(cp).toFixed(1)}`, 18, 648);
    ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('STAMINA', 18, 664);
    ctx.fillStyle = '#26314f'; rr2(74, 656, 82, 8, 4); ctx.fill();
    ctx.fillStyle = cp.stamina > 0.3 ? '#7bd88a' : '#ef476f'; rr2(74, 656, 82 * cp.stamina, 8, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('FATIGUE', 164, 664);
    ctx.fillStyle = '#26314f'; rr2(216, 656, 36, 8, 4); ctx.fill();
    ctx.fillStyle = cp.fatigue > 0.65 ? '#ef476f' : '#f2a007'; rr2(216, 656, 36 * cp.fatigue, 8, 4); ctx.fill();
    if (G.charging) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('SHOT POWER', 18, 682);
      ctx.fillStyle = '#26314f'; rr2(86, 674, 110, 9, 4); ctx.fill();
      ctx.fillStyle = G.charge > 0.9 ? '#ef476f' : '#ffd166'; rr2(86, 674, 110 * G.charge, 9, 4); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.font = '600 10.5px system-ui, sans-serif';
      ctx.fillText('WASD · Shift sprint · Space shoot · X/C pass', 18, 680);
      ctx.fillText('Z tackle · Q switch · F formation · B sub', 18, 694);
    }
    // v3 formation diagram + manager chips
    const form = FORMATIONS[G.formation];
    ctx.fillStyle = 'rgba(10,26,18,0.95)'; rr2(18, 698, 58, 18, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(142,202,230,0.5)'; ctx.lineWidth = 1; rr2(18, 698, 58, 18, 4); ctx.stroke();
    form.anchors.forEach(([u, v], i) => {
      ctx.fillStyle = i === 0 ? '#ffd166' : TEAMS[0].kit;
      ctx.beginPath(); ctx.arc(22 + u * 50, 707 + v * 6.4, 2.6, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.stroke();
    });
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${form.name} ${form.label}`, 82, 711);
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Subs ${G.subsLeft}${G.teamTalk ? ` · ${G.teamTalk}` : ''}${G.morale ? ' 🔥' : ''}`, 254, 711);
    ctx.textAlign = 'left';
  }
  drawMinimap(262, 634, 224, 80);
  drawMomentum(498, 634, 286, 80);
  // commentary feed, latest three lines
  ctx.fillStyle = 'rgba(20,30,58,0.95)'; rr2(796, 634, 466, 80, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.5)'; ctx.lineWidth = 1.2; rr2(796, 634, 466, 80, 7); ctx.stroke();
  ctx.fillStyle = '#ef476f'; rr2(806, 642, 46, 18, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('LIVE', 815, 655);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.fillText('VOSS 🎙 + PRYCE (PUNDIT)', 862, 655);
  ctx.font = '600 12px system-ui, sans-serif';
  G.commentary.slice(-3).forEach((line, i) => {
    ctx.fillStyle = i === 2 ? '#eef3ff' : 'rgba(238,243,255,0.55)';
    let text = line;
    while (ctx.measureText(text).width > 442 && text.length > 8) text = text.slice(0, -2);
    if (text !== line) text += '…';
    ctx.fillText(text, 808, 676 + i * 16);
  });
  // aim marker + pass/shot guide
  if (((G.phase === 'play' || G.phase === 'training') && ball.owner === G.controlled) || G.phase === 'shootout') {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(G.aim.x, G.aim.y, 10, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(G.aim.x - 15, G.aim.y); ctx.lineTo(G.aim.x - 5, G.aim.y);
    ctx.moveTo(G.aim.x + 5, G.aim.y); ctx.lineTo(G.aim.x + 15, G.aim.y);
    ctx.moveTo(G.aim.x, G.aim.y - 15); ctx.lineTo(G.aim.x, G.aim.y - 5);
    ctx.moveTo(G.aim.x, G.aim.y + 5); ctx.lineTo(G.aim.x, G.aim.y + 15); ctx.stroke();
    if (G.passTarget && G.phase === 'play') {
      ctx.strokeStyle = 'rgba(142,202,230,0.55)'; ctx.setLineDash([6, 7]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(G.passTarget.x, G.passTarget.y + 10); ctx.stroke(); ctx.setLineDash([]);
    }
    if (G.charging) {
      ctx.strokeStyle = 'rgba(239,71,111,0.8)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(P.r, clamp(G.aim.y, P.cy - GOAL_HALF, P.cy + GOAL_HALF)); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (G.banner && G.bannerT > 0 && G.phase !== 'shootout') {
    const big = G.banner === 'GOAL!';
    ctx.fillStyle = big ? 'rgba(8,59,76,0.90)' : 'rgba(8,14,30,0.85)';
    const bw = big ? 560 : 440, bh = big ? 104 : 52;
    rr2(P.cx - bw / 2, 168, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; rr2(P.cx - bw / 2, 168, bw, bh, 12); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center';
    ctx.font = `900 ${big ? 58 : 26}px system-ui, sans-serif`;
    ctx.fillText(G.banner, P.cx, 168 + (big ? 62 : 35));
    if (G.bannerSub) { ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillText(G.bannerSub, P.cx, 168 + 92); }
    if (big && G.celebration) {
      ctx.fillStyle = 'rgba(8,14,30,0.88)'; rr2(P.cx - 250, 282, 500, 24, 8); ctx.fill();
      ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 1.6; rr2(P.cx - 250, 282, 500, 24, 8); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`🎉 ${G.celebration} · PYRO · ${chantText().replaceAll('🎵', '').trim()}`, P.cx, 298);
    }
  }
  if (['play', 'goal', 'shootout', 'setpiece', 'training'].includes(G.phase)) drawPlayerCard();
  if (G.phase === 'setpiece' && G.setRoutine === 'pick') drawSetPieceDesigner();
  if (G.phase === 'goal') { drawVarReview(); drawReplay(); }
  if (G.phase === 'shootout') drawShootout();
  drawToasts();
  if (G.subBoard) drawSubBoard();
  if (G.showStats && G.stats) drawStatsPanel(475, 300);
}
function drawPlayerCard() { // v4 live broadcast player card with attributes
  const p = G.controlled;
  if (!p) return;
  const x = 18, y = 152, w = 182, h = 136;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, 'rgba(8,59,76,0.95)'); grad.addColorStop(1, 'rgba(8,14,30,0.95)');
  ctx.fillStyle = grad; rr2(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; rr2(x, y, w, h, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(String(ovrOf(p.attrs, p.role)), x + 12, y + 28);
  ctx.font = 'bold 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(p.role, x + 13, y + 42);
  ctx.fillStyle = '#fff'; ctx.font = '900 14.5px system-ui, sans-serif';
  ctx.fillText(`#${p.num} ${p.name.toUpperCase()}`, x + 46, y + 24);
  ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const status = p.sentOff ? '🟥 SENT OFF' : p.injured ? '✚ INJURED — sub him (B)' : p.yellow ? '🟨 BOOKED' : `★ rating ${rating(p).toFixed(1)} · form ▲`;
  ctx.fillText(`${TEAMS[p.team].short} · ${status}`, x + 46, y + 40);
  ATTR_KEYS.forEach((k, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const bx = x + 12 + col * 88, by = y + 58 + row * 19;
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(k, bx, by + 8);
    ctx.fillStyle = '#26314f'; rr2(bx + 26, by, 38, 8, 4); ctx.fill();
    ctx.fillStyle = p.attrs[k] >= 82 ? '#2fbf71' : p.attrs[k] >= 68 ? '#7bd88a' : p.attrs[k] >= 55 ? '#ffd166' : '#ef476f';
    rr2(bx + 26, by, 38 * p.attrs[k] / 100, 8, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 10.5px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(String(p.attrs[k]), bx + 82, by + 8);
  });
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,209,102,0.92)'; ctx.font = 'italic 600 10px system-ui, sans-serif';
  ctx.fillText(`🔭 Scout: ${SCOUT_NOTES[p.role]}`, x + 12, y + h - 9);
}
function drawSetPieceDesigner() { // v4 routine picker with run arrows
  const opts = [
    ['1', 'NEAR POST', 'flick-on at the front stick'],
    ['2', 'FAR POST', 'overload the back stick'],
    ['3', 'SHORT', 'keep it, work the angle'],
  ];
  const nearSign = ball.y < P.cy ? -1 : 1;
  const targets = [
    { x: P.r - 74, y: P.cy + nearSign * 44 }, { x: P.r - 74, y: P.cy - nearSign * 44 },
    G.passTarget || { x: ball.x + 90, y: ball.y + 60 },
  ];
  targets.forEach((t, i) => {
    ctx.strokeStyle = ['#ffd166', '#7fd4dc', '#7bd88a'][i]; ctx.lineWidth = 2.6; ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y);
    ctx.quadraticCurveTo((ball.x + t.x) / 2, Math.min(ball.y, t.y) - 56, t.x, t.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(t.x, t.y, 13 + Math.sin(G.t * 6 + i) * 2, 0, 6.29); ctx.stroke();
    ctx.fillStyle = ['#ffd166', '#7fd4dc', '#7bd88a'][i]; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(opts[i][0], t.x, t.y + 4.5);
  });
  const x = P.cx - 330, y = 492, w = 660, h = 74;
  ctx.fillStyle = 'rgba(8,14,30,0.95)'; rr2(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2; rr2(x, y, w, h, 12); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`📐 SET-PIECE DESIGNER — ${G.setpiece.kind === 'corner' ? 'CORNER' : 'FREE KICK'} · pick a routine (${Math.ceil(G.setT)}s)`, P.cx, y + 24);
  opts.forEach(([key, name, desc], i) => {
    const bx = x + 16 + i * 214;
    ctx.fillStyle = ['rgba(255,209,102,0.16)', 'rgba(127,212,220,0.16)', 'rgba(123,216,138,0.16)'][i];
    rr2(bx, y + 34, 200, 32, 8); ctx.fill();
    ctx.strokeStyle = ['#ffd166', '#7fd4dc', '#7bd88a'][i]; ctx.lineWidth = 1.6; rr2(bx, y + 34, 200, 32, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 13.5px system-ui, sans-serif';
    ctx.fillText(`${key} · ${name}`, bx + 100, y + 49);
    ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(desc, bx + 100, y + 62);
  });
}
function drawPyro() { // v4 pyro columns at both corners (stadium lv3 / goals)
  if (G.stadium < 3 && G.phase !== 'goal') return;
  for (const cx of [P.x - 26, P.r + 26]) {
    for (let i = 0; i < 26; i++) {
      const ph = (G.t * 1.7 + i * 0.37) % 1;
      const px = cx + Math.sin(i * 7.3) * 13 * ph;
      const py = P.b + 6 - ph * 190;
      ctx.fillStyle = ['#ffd166', '#ef476f', '#7fd4dc', '#ffffff'][i % 4];
      ctx.globalAlpha = 1 - ph;
      ctx.beginPath(); ctx.arc(px, py, 2.8 - ph * 1.4, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#2c3757'; rr2(cx - 7, P.b + 2, 14, 16, 3); ctx.fill();
  }
}
function drawToasts() { // v3 achievement unlock toasts, top-right under possession
  G.toasts.slice(-2).forEach((t, i) => {
    const slide = clamp((4.2 - t.t) * 3, 0, 1) * clamp(t.t * 2, 0, 1);
    const x = 1280 - 318 * slide, y = 152 + i * 58;
    ctx.fillStyle = 'rgba(8,20,34,0.94)'; rr2(x, y, 302, 50, 9); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.8; rr2(x, y, 302, 50, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '24px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(t.icon, x + 12, y + 35);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(t.title, x + 52, y + 21);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillText(t.desc, x + 52, y + 39);
  });
}
function drawSubBoard() { // v3 fourth-official substitution board
  const x = P.cx - 210, y = 520;
  ctx.fillStyle = 'rgba(8,14,30,0.94)'; rr2(x, y, 420, 54, 10); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; rr2(x, y, 420, 54, 10); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ef476f'; ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(`▼ OFF  ${G.subBoard.out}`, P.cx, y + 22);
  ctx.fillStyle = '#2fbf71';
  ctx.fillText(`▲ ON  ${G.subBoard.inn}`, P.cx, y + 44);
}
function drawVarReview() { // v3 VAR: offside line on pitch + check panel
  const v = G.varCheck;
  if (!v) return;
  ctx.strokeStyle = 'rgba(239,71,111,0.95)'; ctx.lineWidth = 2.6; ctx.setLineDash([9, 6]);
  ctx.beginPath(); ctx.moveTo(v.lineX, P.y + 4); ctx.lineTo(v.lineX, P.b - 4); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#ef476f'; rr2(v.lineX - 196, P.y + 8, 104, 19, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('OFFSIDE LINE', v.lineX - 144, P.y + 21);
  const x = 18, y = 300, w = 296, h = 168;
  ctx.fillStyle = 'rgba(5,8,15,0.93)'; rr2(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#8ecae6'; ctx.lineWidth = 2; rr2(x, y, w, h, 10); ctx.stroke();
  ctx.fillStyle = '#8ecae6'; rr2(x + 12, y + 10, 92, 21, 5); ctx.fill();
  ctx.fillStyle = '#08101e'; ctx.font = '900 12.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('▣ VAR CHECK', x + 20, y + 25);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillText('Offside · goal-line · foul in build-up', x + 112, y + 25);
  // mini pitch strip with the line and scorer dot
  ctx.fillStyle = '#175c2e'; ctx.fillRect(x + 14, y + 42, w - 28, 62);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 14, y + 42, w - 28, 62);
  const mx = (px) => x + 14 + clamp((px - 640) / 560, 0, 1) * (w - 28); // zoom: attacking third
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('ATTACKING THIRD →', x + 18, y + 54);
  ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 3.6;
  ctx.beginPath(); ctx.moveTo(mx(v.lineX), y + 42); ctx.lineTo(mx(v.lineX), y + 104); ctx.stroke();
  ctx.fillStyle = '#ef476f'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('LINE', mx(v.lineX), y + 54);
  if (G.lastScorer) {
    ctx.fillStyle = TEAMS[v.team].kit; ctx.beginPath(); ctx.arc(mx(G.lastScorer.x), y + 76, 8, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SCORER', mx(G.lastScorer.x), y + 98);
  }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`Margin to line: ${v.margin >= 0 ? '+' : ''}${v.margin.toFixed(1)} m ${v.margin >= 0 ? 'onside' : 'level'}`, x + 14, y + 128);
  ctx.fillStyle = '#2fbf71'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`✓ CHECK COMPLETE — ${v.verdict}`, x + 14, y + 152);
}
function drawReplay() { // slow-mo replay inset: ball trajectory into the net
  const x = 898, y = 152, w = 364, h = 158;
  ctx.fillStyle = 'rgba(5,8,15,0.92)'; rr2(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 2; rr2(x, y, w, h, 10); ctx.stroke();
  ctx.fillStyle = '#ef476f'; rr2(x + 12, y + 10, 74, 20, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('↺ REPLAY', x + 20, y + 25);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillText(G.lastScorer ? `${G.lastScorer.name} · slow motion` : 'slow motion', x + 96, y + 25);
  const mx = (px) => x + 14 + ((px - P.x) / P.w) * (w - 28);
  const my = (py) => y + 42 + ((py - P.y) / P.h) * (h - 56);
  ctx.fillStyle = '#175c2e'; ctx.fillRect(x + 14, y + 42, w - 28, h - 56);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 14, y + 42, w - 28, h - 56);
  ctx.beginPath(); ctx.moveTo(x + w / 2, y + 42); ctx.lineTo(x + w / 2, y + h - 14); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + 42 + (h - 56) / 2, 18, 0, 6.29); ctx.stroke();
  ctx.strokeRect(x + w - 14 - 44, y + 42 + (h - 56) * 0.22, 44, (h - 56) * 0.56);
  if (G.trail.length > 1) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; ctx.setLineDash([6, 4]); ctx.beginPath();
    G.trail.forEach((t, i) => (i ? ctx.lineTo(mx(t.x), my(t.y)) : ctx.moveTo(mx(t.x), my(t.y))));
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(mx(ball.x), my(ball.y), 4.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#1c1c22'; ctx.stroke();
}
function drawShootout() {
  const so = G.shootout;
  if (!so) return;
  const x = 330, y = 150, w = 620, h = 118;
  ctx.fillStyle = 'rgba(8,14,30,0.92)'; rr2(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; rr2(x, y, w, h, 12); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText(`PENALTY SHOOTOUT · ${STAGES[G.stage]}`, P.cx, y + 34);
  [0, 1].forEach((team) => {
    const ry = y + 58 + team * 30;
    ctx.fillStyle = TEAMS[team].kit; ctx.fillRect(x + 26, ry - 11, 14, 14);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${TEAMS[team].short} ${so.score[team]}`, x + 48, ry + 2);
    const total = Math.max(5, so.kicks[team].length);
    for (let i = 0; i < total; i++) {
      const cx = x + 150 + i * 34;
      const k = so.kicks[team][i];
      ctx.fillStyle = k === 'G' ? '#2fbf71' : k === 'X' ? '#ef476f' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(cx, ry - 4, 11, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      if (k) ctx.fillText(k === 'G' ? '✓' : '✗', cx, ry);
    }
  });
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 13.5px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(so.state === 'aim'
    ? (so.turn === 0 ? 'Aim at a corner — click / Space to shoot' : 'Pick your corner — click / Space to dive')
    : so.result, x + w - 22, y + 104);
  if (so.result && so.state === 'result') {
    ctx.fillStyle = so.scored === (so.turn === 0) ? '#2fbf71' : '#ef476f';
    ctx.font = '900 44px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(so.result, P.cx, 330);
  }
  // v3 shootout dossier: taker order, keeper record, Golden Boot, pressure
  const dx = 18, dy = 300, dw = 288, dh = 196;
  ctx.fillStyle = 'rgba(8,14,30,0.92)'; rr2(dx, dy, dw, dh, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.65)'; ctx.lineWidth = 1.6; rr2(dx, dy, dw, dh, 10); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('SHOOTOUT DOSSIER', dx + 14, dy + 24);
  ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.88)';
  const order = ['L. Marchetti', 'S. Adeyemi', 'T. Nakamura', 'R. Duarte', 'J. Lindqvist'];
  ctx.fillText(`Next up: ${so.turn === 0 ? order[Math.min(4, so.kicks[0].length)] : TEAMS[1].name + ' taker'}`, dx + 14, dy + 48);
  ctx.fillText(`Keepers: Okafor ${teamPlayers(0)[0].ev.saves} saves · ${teamPlayers(1)[0].name.split(' ')[1]} ${teamPlayers(1)[0].ev.saves} saves`, dx + 14, dy + 70);
  const boot = cupTable(G.cupGoals)[0];
  ctx.fillText(boot ? `👟 Golden Boot: ${boot.name} (${boot.n})` : '👟 Golden Boot: wide open', dx + 14, dy + 92);
  ctx.fillText(`Taker card: OVR ${ovrOf(so.shooter.attrs, so.shooter.role)} · SHO ${so.shooter.attrs.SHO} · PAC ${so.shooter.attrs.PAC}`, dx + 14, dy + 114);
  ctx.fillText(`League ${leaguePos('HAR')}${['st', 'nd', 'rd'][leaguePos('HAR') - 1] || 'th'} · budget £${G.budget}k · fans ${G.fans}%`, dx + 14, dy + 132);
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.fillText('PRESSURE METER', dx + 14, dy + 152);
  const pressure = clamp(0.35 + so.round * 0.11 + Math.abs(so.score[0] - so.score[1]) * 0.08, 0, 1);
  ctx.fillStyle = '#26314f'; rr2(dx + 14, dy + 158, dw - 28, 12, 6); ctx.fill();
  const pg = ctx.createLinearGradient(dx + 14, 0, dx + dw - 14, 0);
  pg.addColorStop(0, '#2fbf71'); pg.addColorStop(0.6, '#ffd166'); pg.addColorStop(1, '#ef476f');
  ctx.fillStyle = pg; rr2(dx + 14, dy + 158, (dw - 28) * pressure, 12, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(pressure * 100)}%`, dx + dw - 14, dy + 152);
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('Corners beat keepers. Centre is a coin flip.', dx + 14, dy + 182);
  // goal-mouth target zones while aiming
  if (so.state === 'aim') {
    ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]);
    ctx.strokeRect(P.r - 26, P.cy - GOAL_HALF, 26, GOAL_HALF * 2);
    ctx.beginPath(); ctx.moveTo(P.r - 26, P.cy); ctx.lineTo(P.r, P.cy); ctx.stroke(); ctx.setLineDash([]);
  }
}
function drawStatsPanel(x, y) {
  const s = G.stats, poss = s.poss[0] + s.poss[1] || 1;
  ctx.fillStyle = 'rgba(8,14,30,0.90)'; rr2(x, y, 330, 276, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.65)'; ctx.lineWidth = 1.8; rr2(x, y, 330, 276, 12); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('MATCH STATS', x + 165, y + 28);
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = '#7fd4dc'; ctx.fillText(TEAMS[0].short, x + 62, y + 54);
  ctx.fillStyle = '#ffd166'; ctx.fillText(TEAMS[1].short, x + 268, y + 54);
  const rows = [
    ['Possession', `${Math.round(s.poss[0] / poss * 100)}%`, `${Math.round(s.poss[1] / poss * 100)}%`],
    ['Shots', s.shots[0], s.shots[1]], ['On target', s.onTarget[0], s.onTarget[1]],
    ['Passes', s.passes[0], s.passes[1]], ['Tackles won', s.tackles[0], s.tackles[1]],
    ['Corners', s.corners[0], s.corners[1]], ['Fouls', s.fouls[0], s.fouls[1]],
    ['Saves', s.saves[0], s.saves[1]], ['Expected goals (xG)', s.xg[0].toFixed(2), s.xg[1].toFixed(2)],
  ];
  ctx.font = '600 14px system-ui, sans-serif';
  rows.forEach(([label, a, b], i) => {
    const ry = y + 82 + i * 21;
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(label, x + 165, ry);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(String(a), x + 62, ry); ctx.fillText(String(b), x + 268, ry);
    ctx.font = '600 14px system-ui, sans-serif';
  });
}
function drawTrophy(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const gold = ctx.createLinearGradient(-30, -50, 30, 40);
  gold.addColorStop(0, '#ffe9a3'); gold.addColorStop(0.5, '#f2b705'); gold.addColorStop(1, '#b97e04');
  ctx.fillStyle = gold;
  ctx.beginPath(); ctx.moveTo(-30, -52); ctx.lineTo(30, -52); ctx.lineTo(24, -8);
  ctx.quadraticCurveTo(20, 16, 6, 20); ctx.lineTo(6, 34); ctx.lineTo(20, 34); ctx.lineTo(20, 46);
  ctx.lineTo(-20, 46); ctx.lineTo(-20, 34); ctx.lineTo(-6, 34); ctx.lineTo(-6, 20);
  ctx.quadraticCurveTo(-20, 16, -24, -8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(-36, -34, 14, Math.PI * 0.4, Math.PI * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.arc(36, -34, 14, -Math.PI * 0.55, Math.PI * 0.6); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-13, -30, 6, 17, 0.25, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7a5203'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('FINAL', 0, -18);
  ctx.restore();
}
function drawBracket(x, y, w, h, compact) {
  STAGES.forEach((stage, i) => {
    const bw = (w - 24) / 3, bx = x + i * (bw + 12);
    const res = G.cupResults[i], opp = OPPONENTS[i];
    ctx.fillStyle = i === G.stage ? 'rgba(14,124,134,0.92)' : 'rgba(20,30,58,0.92)';
    rr2(bx, y, bw, h, 9); ctx.fill();
    ctx.strokeStyle = i === G.stage ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; rr2(bx, y, bw, h, 9); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166'; ctx.font = `900 ${compact ? 11 : 13}px system-ui, sans-serif`;
    ctx.fillText(stage, bx + bw / 2, y + (compact ? 17 : 22));
    ctx.fillStyle = TEAMS[0].kit; ctx.fillRect(bx + bw / 2 - (compact ? 46 : 52), y + (compact ? 24 : 32), 13, 13);
    ctx.fillStyle = opp.kit; ctx.fillRect(bx + bw / 2 + (compact ? 33 : 39), y + (compact ? 24 : 32), 13, 13);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${compact ? 13 : 16}px system-ui, sans-serif`;
    ctx.fillText(`HAR v ${opp.short}`, bx + bw / 2, y + (compact ? 36 : 45));
    ctx.font = `600 ${compact ? 11 : 13}px system-ui, sans-serif`;
    ctx.fillStyle = res ? (res.won ? '#7bd88a' : '#ef476f') : 'rgba(255,255,255,0.75)';
    ctx.fillText(res ? `${res.won ? '✓' : '✗'} ${res.score[0]}–${res.score[1]}${res.pens ? ` (${res.pens[0]}–${res.pens[1]} pens)` : ''}`
      : i === G.stage ? 'TONIGHT' : opp.name, bx + bw / 2, y + h - (compact ? 8 : 12));
  });
}
function drawCabinetStrip(x, y, w) { // v3 achievements cabinet, one row of trophies
  ctx.fillStyle = 'rgba(8,14,30,0.92)'; rr2(x, y, w, 38, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.4; rr2(x, y, w, 38, 9); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`🏆 CABINET ${G.achievements.length}/${ACHIEVEMENTS.length}`, x + 14, y + 24);
  ACHIEVEMENTS.forEach((a, i) => {
    const cx = x + 150 + i * 62, got = G.achievements.includes(a.id);
    ctx.globalAlpha = got ? 1 : 0.28;
    ctx.font = '19px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(a.icon, cx, y + 26);
    ctx.globalAlpha = 1;
    if (got) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, y + 19, 15, 0, 6.29); ctx.stroke(); }
  });
  const boot = cupTable(G.cupGoals)[0];
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(boot ? `👟 ${boot.name} ${boot.n}` : '👟 boot race open', x + w - 14, y + 24);
}
function drawGoldenBoot(x, y, w) { // v3 cup scoring race + assist / clean-sheet leaders
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('👟 GOLDEN BOOT RACE', x, y);
  const rows = cupTable(G.cupGoals).slice(0, 5);
  ctx.font = '600 12.5px system-ui, sans-serif';
  if (!rows.length) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('No cup goals yet', x, y + 22); }
  rows.forEach((r, i) => {
    const ry = y + 22 + i * 20;
    ctx.fillStyle = i === 0 ? '#ffd166' : '#fff'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}. ${r.name}`, x, ry);
    ctx.fillStyle = '#26314f'; rr2(x + w - 86, ry - 9, 58, 8, 4); ctx.fill();
    ctx.fillStyle = '#f2a007'; rr2(x + w - 86, ry - 9, 58 * (r.n / rows[0].n), 8, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(String(r.n), x + w, ry);
    ctx.font = '600 12.5px system-ui, sans-serif';
  });
  const ast = cupTable(G.cupAssists)[0], cs = cupTable(G.cleanSheets)[0];
  ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.font = '600 11.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(ast ? `🎩 Assists: ${ast.name} (${ast.n})` : '🎩 Assists: —', x, y + 132);
  ctx.fillText(cs ? `🧤 Clean sheets: ${cs.name} (${cs.n})` : '🧤 Clean sheets: —', x, y + 152);
}
function drawMenu() {
  ctx.fillStyle = 'rgba(6,10,24,0.62)'; ctx.fillRect(0, 126, W, 502);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT FINAL', P.cx, 190);
  ctx.fillStyle = '#eef3ff'; ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(`Cup + season: three ties, one trophy, an 8-team league beside it. Tonight — ${STAGES[G.stage].toLowerCase()} v ${TEAMS[1].name}. Level means penalties.`, P.cx, 218);
  drawBracket(238, 228, 804, 74, false);
  // v3 formation selector (F) with mini diagrams + kit selector (K)
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.textAlign = 'center';
  ctx.fillText('FORMATION (F)', 470, 320); ctx.fillText('KIT (K) — EARNED BY CUP PROGRESS', 880, 320);
  FORMATIONS.forEach((f, i) => {
    const x = 238 + i * 118, y = 328;
    ctx.fillStyle = G.formation === i ? '#0e7c86' : 'rgba(20,30,58,0.92)'; rr2(x, y, 110, 44, 8); ctx.fill();
    ctx.strokeStyle = G.formation === i ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.8; rr2(x, y, 110, 44, 8); ctx.stroke();
    ctx.fillStyle = 'rgba(10,26,18,0.9)'; rr2(x + 6, y + 6, 44, 32, 4); ctx.fill();
    f.anchors.forEach(([u, v], ai) => {
      ctx.fillStyle = ai === 0 ? '#ffd166' : '#7fd4dc';
      ctx.beginPath(); ctx.arc(x + 10 + u * 36, y + 22 + v * 11, 2.7, 0, 6.29); ctx.fill();
    });
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12.5px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(f.name, x + 56, y + 20);
    ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(f.label === 'Kitchen Sink' ? 'Sink' : f.label, x + 56, y + 35);
  });
  KITS.forEach((k, i) => {
    const x = 730 + i * 82, y = 328, unlocked = kitUnlocked(i);
    ctx.fillStyle = G.kit === i ? 'rgba(14,124,134,0.95)' : 'rgba(20,30,58,0.92)'; rr2(x, y, 76, 44, 8); ctx.fill();
    ctx.strokeStyle = G.kit === i ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.8; rr2(x, y, 76, 44, 8); ctx.stroke();
    ctx.save(); rr2(x + 22, y + 5, 32, 24, 4); ctx.clip();
    ctx.fillStyle = k.kit; ctx.fillRect(x + 22, y + 5, 32, 24);
    ctx.fillStyle = k.kit2;
    if (k.pattern === 'stripes') { for (let s = 0; s < 3; s++) ctx.fillRect(x + 26 + s * 10, y + 5, 5, 24); }
    else if (k.pattern === 'checker') { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if ((r + c) % 2) ctx.fillRect(x + 22 + c * 11, y + 5 + r * 8, 11, 8); }
    else if (k.pattern === 'sash') { ctx.beginPath(); ctx.moveTo(x + 22, y + 29); ctx.lineTo(x + 42, y + 5); ctx.lineTo(x + 54, y + 5); ctx.lineTo(x + 34, y + 29); ctx.fill(); }
    else ctx.fillRect(x + 22, y + 14, 32, 6);
    ctx.restore();
    ctx.fillStyle = unlocked ? '#fff' : 'rgba(255,255,255,0.45)'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(unlocked ? k.name : `🔒 ${k.name}`, x + 38, y + 40);
  });
  DIFFS.forEach((d, i) => {
    const x = P.cx - 330 + i * 230, y = 382;
    ctx.fillStyle = G.diff === i ? '#0e7c86' : 'rgba(20,30,58,0.92)';
    rr2(x, y, 200, 44, 10); ctx.fill();
    ctx.strokeStyle = G.diff === i ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.2; rr2(x, y, 200, 44, 10); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${d.name}`, x + 100, y + 29);
  });
  // weather + match-length selectors
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('WEATHER (W)', 400, 444); ctx.fillText('MATCH LENGTH (L)', 880, 444);
  WEATHERS.forEach((wname, i) => {
    const x = 238 + i * 112, y = 452;
    ctx.fillStyle = G.weather === i ? '#0e7c86' : 'rgba(20,30,58,0.92)'; rr2(x, y, 104, 38, 8); ctx.fill();
    ctx.strokeStyle = G.weather === i ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.8; rr2(x, y, 104, 38, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(wname.replace(' night', ''), x + 52, y + 25);
  });
  [60, 120, 240].forEach((secs, i) => {
    const x = 718 + i * 112, y = 452;
    ctx.fillStyle = G.matchLen === secs ? '#0e7c86' : 'rgba(20,30,58,0.92)'; rr2(x, y, 104, 38, 8); ctx.fill();
    ctx.strokeStyle = G.matchLen === secs ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.8; rr2(x, y, 104, 38, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${secs / 60} min`, x + 52, y + 25);
  });
  for (const [bx, label, sub] of [[238, '📊 G · SEASON HUB', 'league · scouts · stadium'], [872, '🎯 D · TRAINING', `target drill · best ${G.drillBest}`]]) {
    ctx.fillStyle = 'rgba(20,30,58,0.95)'; rr2(bx, 498, 170, 54, 12); ctx.fill();
    ctx.strokeStyle = '#7fd4dc'; ctx.lineWidth = 2; rr2(bx, 498, 170, 54, 12); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(label, bx + 85, 522);
    ctx.font = '600 10.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(sub, bx + 85, 540);
  }
  ctx.fillStyle = '#ffd166'; rr2(P.cx - 170, 498, 340, 54, 12); ctx.fill();
  ctx.fillStyle = '#1c1c22'; ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(`▶  KICK OFF · ${STAGES[G.stage]}`, P.cx, 534);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText('WASD move · Shift sprint · Space shot · X/C pass · Z tackle · Q switch · F formation · B sub · T stats · G season hub · D training · N dusk/night', P.cx, 572);
  drawCabinetStrip(238, 584, 804);
}
function drawHalftime() { // v3 manager: dressing-room team talk + fatigue report
  ctx.fillStyle = 'rgba(6,10,24,0.58)'; ctx.fillRect(0, 126, W, 502);
  const x = 238, y = 150, w = 804, h = 430;
  ctx.fillStyle = 'rgba(8,14,30,0.95)'; rr2(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; rr2(x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 36px system-ui, sans-serif';
  ctx.fillText('HALF-TIME', P.cx, y + 50);
  ctx.fillStyle = '#fff'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name} ${G.score[0]}–${G.score[1]} ${TEAMS[1].name}`, P.cx, y + 88);
  const s = G.stats, poss = s.poss[0] + s.poss[1] || 1;
  ctx.font = '600 13.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Possession ${Math.round(s.poss[0] / poss * 100)}% · Shots ${s.shots[0]}–${s.shots[1]} · xG ${s.xg[0].toFixed(2)}–${s.xg[1].toFixed(2)} · Shape ${FORMATIONS[G.formation].name} ${FORMATIONS[G.formation].label}`, P.cx, y + 114);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('MANAGER — CHOOSE YOUR TEAM TALK', P.cx, y + 148);
  TEAM_TALKS.forEach((talk, i) => {
    const bx = x + 36 + i * 252, by = y + 164;
    ctx.fillStyle = 'rgba(14,124,134,0.92)'; rr2(bx, by, 236, 96, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; rr2(bx, by, 236, 96, 12); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '30px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(talk.icon, bx + 118, by + 40);
    ctx.fillStyle = '#fff'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${talk.name}`, bx + 118, by + 66);
    ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(talk.desc, bx + 118, by + 85);
  });
  // fatigue report + bench
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('FATIGUE REPORT (B = substitute the most tired)', x + 36, y + 292);
  teamPlayers(0).forEach((p, i) => {
    const fx = x + 36 + (i % 3) * 252, fy = y + 314 + Math.floor(i / 3) * 30;
    ctx.fillStyle = '#fff'; ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`#${p.num} ${p.name}`, fx, fy);
    ctx.fillStyle = '#26314f'; rr2(fx + 128, fy - 9, 92, 9, 4); ctx.fill();
    ctx.fillStyle = p.fatigue > 0.65 ? '#ef476f' : p.fatigue > 0.4 ? '#f2a007' : '#7bd88a';
    rr2(fx + 128, fy - 9, 92 * p.fatigue, 9, 4); ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(G.bench.length ? `Bench: ${G.bench.map((b) => `${b.num} ${b.name} (${b.note})`).join(' · ')}` : 'Bench empty — all three changes used', x + 36, y + 396);
}
function drawFullTime() {
  ctx.fillStyle = 'rgba(6,10,24,0.45)'; ctx.fillRect(0, 126, W, 502);
  const x = 118, y = 138, w = 1044, h = 462;
  ctx.fillStyle = 'rgba(8,14,30,0.94)'; rr2(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; rr2(x, y, w, h, 16); ctx.stroke();
  const [a, b] = G.score, winner = matchWinner(), won = winner === 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 37px system-ui, sans-serif';
  ctx.fillText(won && G.stage === 2 ? '🏆 CHAMPIONS!' : 'FULL TIME', P.cx, y + 50);
  // left column: animated trophy lift (champions) or the trophy, score, stats
  const lx = x + 196;
  if (won && G.stage === 2) {
    const lift = Math.abs(Math.sin(G.t * 2.4)) * 10;
    for (let i = 0; i < 12; i++) { // sunburst rays behind the lift
      const ang = (i / 12) * 6.283 + G.t * 0.25;
      ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(lx, y + 128);
      ctx.lineTo(lx + Math.cos(ang) * 92, y + 128 + Math.sin(ang) * 72); ctx.stroke();
    }
    // captain silhouette hoisting the cup
    ctx.fillStyle = TEAMS[0].kit; rr2(lx - 13, y + 162 - lift * 0.4, 26, 32, 7); ctx.fill();
    ctx.fillStyle = '#b97a4e'; ctx.beginPath(); ctx.arc(lx, y + 152 - lift * 0.4, 9, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#b97a4e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lx - 11, y + 168 - lift * 0.4); ctx.lineTo(lx - 24, y + 112 - lift); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx + 11, y + 168 - lift * 0.4); ctx.lineTo(lx + 24, y + 112 - lift); ctx.stroke();
    drawTrophy(lx, y + 88 - lift, 0.8);
    ctx.fillStyle = '#ffd166'; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('CAPTAIN LIFTS THE FLOODLIGHT CUP', lx, y + 202);
  } else drawTrophy(lx, y + 122, 0.92);
  ctx.fillStyle = '#fff'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name} ${a}–${b} ${TEAMS[1].name}`, lx, y + 238);
  ctx.font = 'bold 15.5px system-ui, sans-serif'; ctx.fillStyle = won ? '#7bd88a' : '#ef476f';
  ctx.fillText(G.shootout ? `Harborlight ${won ? 'win' : 'lose'} ${G.shootout.score[0]}–${G.shootout.score[1]} on penalties`
    : won ? (G.stage === 2 ? 'Harborlight lift the Floodlight trophy!' : `Harborlight advance to the ${STAGES[G.stage + 1].toLowerCase()}!`)
    : `${TEAMS[1].name} win — retry the tie`, lx, y + 264);
  ctx.font = '600 12.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(G.scorers.length ? G.scorers.map((sc) => `${sc.name} ${sc.minute}'`).join(' · ') : 'No goals in ninety minutes', lx, y + 290);
  const s = G.stats, poss = s.poss[0] + s.poss[1] || 1;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`Possession ${Math.round(s.poss[0] / poss * 100)}%–${Math.round(s.poss[1] / poss * 100)}% · Shots ${s.shots[0]}–${s.shots[1]} · xG ${s.xg[0].toFixed(2)}–${s.xg[1].toFixed(2)}`, lx, y + 316);
  ctx.fillText(`Corners ${s.corners[0]}–${s.corners[1]} · Passes ${s.passes[0]}–${s.passes[1]} · Saves ${s.saves[0]}–${s.saves[1]} · Fouls ${s.fouls[0]}–${s.fouls[1]}`, lx, y + 338);
  ctx.fillText(`Shape ${FORMATIONS[G.formation].name} ${FORMATIONS[G.formation].label}${G.teamTalk ? ` · ${G.teamTalk} talk` : ''} · subs ${3 - G.subsLeft}/3 · kit ${KITS[G.kit].name}`, lx, y + 360);
  ctx.fillStyle = '#7fd4dc'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(`League ${leaguePos('HAR')}${['st', 'nd', 'rd'][leaguePos('HAR') - 1] || 'th'} · £${G.budget}k · fans ${G.fans}% · board ${G.board}% · 🏟 LV${G.stadium} (G)`, lx, y + 378);
  ctx.fillStyle = '#ffd166'; rr2(lx - 150, y + 386, 300, 42, 11); ctx.fill();
  ctx.fillStyle = '#1c1c22'; ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(won && G.stage < 2 ? `▶  ${STAGES[G.stage + 1]}` : won ? '↻  NEW CUP RUN' : '↻  RETRY THE TIE', lx, y + 416);
  // middle column: player ratings + man of the match
  const rx = x + 420, rw = 292;
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('HARBORLIGHT RATINGS', rx, y + 92);
  const squad = teamPlayers(0).map((pl) => ({ pl, r: rating(pl) })).sort((m, n) => n.r - m.r);
  squad.forEach(({ pl, r }, i) => {
    const ry = y + 118 + i * 33;
    ctx.fillStyle = i === 0 ? '#ffd166' : '#fff'; ctx.font = 'bold 13.5px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${i === 0 ? '★ ' : ''}#${pl.num} ${pl.name} ${pl.role}${pl.isSub ? ' (sub)' : ''}`, rx, ry);
    ctx.fillStyle = '#26314f'; rr2(rx, ry + 6, rw - 52, 8, 4); ctx.fill();
    ctx.fillStyle = r >= 8 ? '#2fbf71' : r >= 7 ? '#7bd88a' : r >= 6.4 ? '#ffd166' : '#ef476f';
    rr2(rx, ry + 6, (rw - 52) * (r / 10), 8, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(r.toFixed(1), rx + rw, ry + 4);
  });
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`★ Man of the match: ${squad[0].pl.name} (${squad[0].r.toFixed(1)})`, rx, y + 338);
  drawBracket(rx, y + 356, rw, 62, true);
  // right column: v3 Golden Boot race + achievements cabinet
  const gx = x + 748, gw = w - 748 - 28;
  drawGoldenBoot(gx, y + 92, gw);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`🏆 CABINET ${G.achievements.length}/${ACHIEVEMENTS.length}`, gx, y + 272);
  ACHIEVEMENTS.forEach((ach, i) => {
    const cx = gx + 24 + (i % 5) * 54, cy = y + 300 + Math.floor(i / 5) * 54;
    const got = G.achievements.includes(ach.id);
    ctx.globalAlpha = got ? 1 : 0.25;
    ctx.font = '25px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ach.icon, cx, cy);
    ctx.globalAlpha = 1;
    if (got) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy - 8, 20, 0, 6.29); ctx.stroke(); }
    ctx.fillStyle = got ? '#fff' : 'rgba(255,255,255,0.4)'; ctx.font = '600 8.5px system-ui, sans-serif';
    ctx.fillText(ach.name.split(' ')[0], cx, cy + 16);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  const nextKit = KITS.findIndex((k, i) => !kitUnlocked(i));
  ctx.fillText(nextKit > 0 ? `🔒 Next kit: ${KITS[nextKit].name} — ${KITS[nextKit].unlock}` : '👕 All kits unlocked — wear them proud', gx, y + 418);
  // v4 press-conference strip across the foot of the panel
  const py = y + h - 34;
  ctx.fillStyle = 'rgba(20,30,58,0.96)'; rr2(x + 14, py, w - 28, 26, 8); ctx.fill();
  ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 1.6; rr2(x + 14, py, w - 28, 26, 8); ctx.stroke();
  ctx.textAlign = 'left'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillStyle = '#ef476f';
  ctx.fillText('🎙 PRESS:', x + 26, py + 17);
  ctx.fillStyle = '#fff'; ctx.font = '600 12px system-ui, sans-serif';
  if (G.press && G.press.done) {
    ctx.fillText(`"${G.press.choice}" — fans ${G.fans}% · board ${G.board}% · gate £${G.press.gate}k + prize £${G.press.prize}k banked · G = season hub (league, scouts, stadium)`, x + 104, py + 17);
  } else {
    ctx.fillText(`Answer the media:  1 Praise the fans (+fans)   ·   2 Credit the players (+morale)   ·   3 ${won ? 'Stay humble' : 'Own the defeat'} (+board)`, x + 104, py + 17);
  }
}
function drawSeason() { // v4 season hub: league table, scouts, stadium, finances
  ctx.fillStyle = 'rgba(6,10,24,0.62)'; ctx.fillRect(0, 126, W, 502);
  const x = 118, y = 138, w = 1044, h = 462;
  ctx.fillStyle = 'rgba(8,14,30,0.96)'; rr2(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#7fd4dc'; ctx.lineWidth = 2.6; rr2(x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText('📊 SEASON HUB — FLOODLIGHT LEAGUE', P.cx, y + 44);
  ctx.font = '600 13px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Budget £${G.budget}k · Fans ${G.fans}% · Board ${G.board}% · Stadium LV${G.stadium} ${STADIUM_LEVELS[G.stadium - 1]} · ${G.kickoff === 'dusk' ? '🌇 dusk' : '🌙 night'} kickoffs (N)`, P.cx, y + 68);
  // left: league table
  const tx = x + 32, tw = 500;
  ctx.fillStyle = '#7fd4dc'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('LEAGUE TABLE', tx, y + 98);
  ctx.font = 'bold 10.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.6)';
  const cols = [['#', 0], ['TEAM', 30], ['P', 252], ['W', 282], ['D', 312], ['L', 342], ['GD', 378], ['PTS', 420], ['FORM', 458]];
  cols.forEach(([label, off]) => ctx.fillText(label, tx + off, y + 116));
  leagueSorted().forEach((t, i) => {
    const ry = y + 126 + i * 36;
    const mine = t.short === 'HAR';
    ctx.fillStyle = mine ? 'rgba(14,124,134,0.85)' : i < 2 ? 'rgba(255,209,102,0.13)' : 'rgba(20,30,58,0.7)';
    rr2(tx - 6, ry, tw, 31, 7); ctx.fill();
    if (mine) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; rr2(tx - 6, ry, tw, 31, 7); ctx.stroke(); }
    ctx.fillStyle = t.kit; ctx.fillRect(tx + 22, ry + 8, 14, 14);
    ctx.fillStyle = '#fff'; ctx.font = mine ? '900 13.5px system-ui, sans-serif' : '600 13px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), tx, ry + 21);
    ctx.fillText(t.name, tx + 44, ry + 21);
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillText(String(t.p), tx + 252, ry + 21);
    ctx.fillText(String(t.w), tx + 282, ry + 21);
    ctx.fillText(String(t.d), tx + 312, ry + 21);
    ctx.fillText(String(t.l), tx + 342, ry + 21);
    ctx.fillText(`${t.gf - t.ga >= 0 ? '+' : ''}${t.gf - t.ga}`, tx + 378, ry + 21);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText(String(t.pts), tx + 420, ry + 21);
    (t.form.length ? t.form : ['–']).forEach((f, fi) => {
      ctx.fillStyle = f === 'W' ? '#2fbf71' : f === 'D' ? '#f2a007' : f === 'L' ? '#ef476f' : 'rgba(255,255,255,0.3)';
      ctx.beginPath(); ctx.arc(tx + 462 + fi * 17, ry + 15, 7.5, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#08101e'; ctx.font = '900 9px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(f, tx + 462 + fi * 17, ry + 18.5);
      ctx.textAlign = 'left';
    });
  });
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillText(G.seasonResults.length ? `Latest: ${G.seasonResults.slice(0, 3).join(' · ')}` : 'Cup ties count in the league — win and climb.', tx, y + 126 + 8 * 36 + 22);
  // right: scout shortlist + stadium
  const rx = x + 566, rw = w - 566 - 32;
  ctx.fillStyle = '#7fd4dc'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('🔭 SCOUT SHORTLIST — 1/2/3 TO SIGN', rx, y + 98);
  SCOUT_TARGETS.forEach((t, i) => {
    const ry = y + 108 + i * 74, signed = G.scouted.includes(t.name);
    ctx.fillStyle = signed ? 'rgba(47,191,113,0.18)' : 'rgba(20,30,58,0.85)';
    rr2(rx, ry, rw, 66, 10); ctx.fill();
    ctx.strokeStyle = signed ? '#2fbf71' : 'rgba(127,212,220,0.55)'; ctx.lineWidth = 1.6; rr2(rx, ry, rw, 66, 10); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.fillText(String(ovrOf(t.attrs, t.role)), rx + 14, ry + 30);
    ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(t.role, rx + 15, ry + 44);
    ctx.fillStyle = '#fff'; ctx.font = '900 14.5px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · #${t.num} ${t.name}`, rx + 52, ry + 24);
    ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText(t.note, rx + 52, ry + 41);
    ctx.fillText(ATTR_KEYS.map((k) => `${k} ${t.attrs[k]}`).join(' · '), rx + 52, ry + 57);
    ctx.textAlign = 'right';
    ctx.fillStyle = signed ? '#2fbf71' : G.budget >= t.cost ? '#ffd166' : '#ef476f';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(signed ? '✓ SIGNED' : `£${t.cost}k`, rx + rw - 14, ry + 30);
    ctx.textAlign = 'left';
  });
  const uy = y + 108 + 3 * 74 + 8;
  ctx.fillStyle = 'rgba(20,30,58,0.85)'; rr2(rx, uy, rw, 62, 10); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.6; rr2(rx, uy, rw, 62, 10); ctx.stroke();
  ctx.fillStyle = '#ffd166'; ctx.font = '900 14.5px system-ui, sans-serif';
  ctx.fillText(`🏟 STADIUM LV${G.stadium} — ${STADIUM_LEVELS[G.stadium - 1]}`, rx + 14, uy + 24);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 11.5px system-ui, sans-serif';
  ctx.fillText(G.stadium >= 3 ? 'Maxed out: LED ring, pyro and the light show are live.'
    : `U · Upgrade to ${STADIUM_LEVELS[G.stadium]} for £${G.stadium === 1 ? 35 : 55}k — bigger gates, happier fans.`, rx + 14, uy + 44);
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText('1/2/3 sign scout · U upgrade stadium · N dusk/night · D training drill · Esc / G back', P.cx, y + h - 18);
}
function drawTraining() { // v4 training ground overlay: targets, cones, drill HUD
  const d = G.drill;
  if (!d) return;
  // cones slalom
  for (let i = 0; i < 7; i++) {
    const cx = 420 + i * 62, cy = P.cy + (i % 2 ? 86 : -86);
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx - 13, cy + 12); ctx.lineTo(cx + 13, cy + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - 8, cy - 5, 16, 5);
  }
  // corner targets in the goal mouth, gold one is live
  DRILL_TARGETS().forEach((t, i) => {
    const live = i === d.target;
    ctx.strokeStyle = live ? '#ffd166' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = live ? 3.4 : 1.8;
    ctx.beginPath(); ctx.arc(t.x - 12, t.y, live ? 21 + Math.sin(G.t * 7) * 3 : 17, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.arc(t.x - 12, t.y, 7, 0, 6.29); ctx.stroke();
    if (live) { ctx.fillStyle = '#ffd166'; ctx.font = '900 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('TARGET', t.x - 12, t.y - 30); }
  });
  const x = P.cx - 330, y = 148, w = 660, h = 76;
  ctx.fillStyle = 'rgba(8,14,30,0.95)'; rr2(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2.4; rr2(x, y, w, h, 12); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`🎯 TRAINING GROUND — ${d.score} PTS`, P.cx, y + 32);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`⏱ ${Math.max(0, Math.ceil(d.t))}s · streak x${d.streak} · best ${Math.max(G.drillBest, d.score)} · 400+ = morale boost`, P.cx, y + 54);
  ctx.font = '600 11.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('WASD move · mouse aims · hold Space, release to shoot the gold target · Esc finish', P.cx, y + 70);
}
function render() {
  ctx.save();
  if (G.shake > 0) ctx.translate(rr(-G.shake, G.shake) * 0.4, rr(-G.shake, G.shake) * 0.4);
  drawStadium();
  drawPitch();
  drawDugoutAndPhotographers();
  const sorted = [...G.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(p);
  drawBall();
  for (const c of G.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); ctx.restore();
  }
  ctx.restore();
  if (G.phase === 'goal' || G.phase === 'fulltime') { // confetti cannon cones
    for (const cx of [P.x + 6, P.r - 6]) {
      ctx.fillStyle = '#2c3757';
      ctx.beginPath(); ctx.moveTo(cx - 9, P.b + 8); ctx.lineTo(cx + 9, P.b + 8);
      ctx.lineTo(cx + (cx < P.cx ? 16 : -16), P.b - 16); ctx.lineTo(cx + (cx < P.cx ? 2 : -2), P.b - 20);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx + (cx < P.cx ? 9 : -9), P.b - 18, 4, 0, 6.29); ctx.fill();
    }
  }
  if (G.phase === 'goal' || G.phase === 'fulltime') drawPyro();
  drawHUD();
  if (G.phase === 'menu') drawMenu();
  if (G.phase === 'season') drawSeason();
  if (G.phase === 'training') drawTraining();
  if (G.phase === 'halftime') drawHalftime();
  if (G.phase === 'fulltime') drawFullTime();
  if (G.phase === 'paused') {
    ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fillRect(0, 126, W, 502);
    ctx.fillStyle = '#fff'; ctx.font = '900 44px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', P.cx, 380);
  }
}

// ---------- input ----------
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
canvas.addEventListener('pointermove', (e) => { G.aim = toGame(e); });
canvas.addEventListener('pointerdown', (e) => {
  audio();
  const m = toGame(e); G.aim = m;
  if (G.phase === 'menu') {
    FORMATIONS.forEach((f, i) => {
      const x = 238 + i * 118;
      if (m.x > x && m.x < x + 110 && m.y > 328 && m.y < 372) setFormation(i, true);
    });
    KITS.forEach((k, i) => {
      const x = 730 + i * 82;
      if (m.x > x && m.x < x + 76 && m.y > 328 && m.y < 372 && kitUnlocked(i)) { G.kit = i; applyKit(); }
    });
    DIFFS.forEach((d, i) => {
      const x = P.cx - 330 + i * 230;
      if (m.x > x && m.x < x + 200 && m.y > 382 && m.y < 426) G.diff = i;
    });
    WEATHERS.forEach((wname, i) => {
      const x = 238 + i * 112;
      if (m.x > x && m.x < x + 104 && m.y > 452 && m.y < 490) G.weather = i;
    });
    [60, 120, 240].forEach((secs, i) => {
      const x = 718 + i * 112;
      if (m.x > x && m.x < x + 104 && m.y > 452 && m.y < 490) G.matchLen = secs;
    });
    if (m.x > 238 && m.x < 408 && m.y > 498 && m.y < 552) { G.returnPhase = 'menu'; G.phase = 'season'; }
    if (m.x > 872 && m.x < 1042 && m.y > 498 && m.y < 552) startTraining();
    if (m.x > P.cx - 170 && m.x < P.cx + 170 && m.y > 498 && m.y < 552) startMatch();
    return;
  }
  if (G.phase === 'season') {
    SCOUT_TARGETS.forEach((t, i) => {
      const ry = 138 + 108 + i * 74;
      if (m.x > 684 && m.x < 1130 && m.y > ry && m.y < ry + 66) signScout(i);
    });
    if (m.x > 684 && m.x < 1130 && m.y > 476 && m.y < 538) upgradeStadium();
    return;
  }
  if (G.phase === 'training') {
    if (ball.owner === G.controlled) { G.charging = true; G.charge = 0; }
    return;
  }
  if (G.phase === 'setpiece' && G.setRoutine === 'pick') {
    for (let i = 0; i < 3; i++) {
      const bx = P.cx - 330 + 16 + i * 214;
      if (m.x > bx && m.x < bx + 200 && m.y > 526 && m.y < 558) executeRoutine(i);
    }
    return;
  }
  if (G.phase === 'halftime') {
    TEAM_TALKS.forEach((talk, i) => {
      const bx = 238 + 36 + i * 252;
      if (m.x > bx && m.x < bx + 236 && m.y > 314 && m.y < 410) chooseTalk(i);
    });
    return;
  }
  if (G.phase === 'fulltime') {
    if (m.y > 566 && m.y < 592 && G.press && !G.press.done) { // press strip thirds
      pressAnswer(clamp(Math.floor((m.x - 132) / 338), 0, 2));
      return;
    }
    if (m.x > 164 && m.x < 464 && m.y > 516 && m.y < 566) advanceCup();
    return;
  }
  if (G.phase === 'shootout') { takeKick(); return; }
  if (G.phase === 'play' && ball.owner === G.controlled) { G.charging = true; G.charge = 0; }
});
window.addEventListener('pointerup', () => {
  if (G.charging && (G.phase === 'play' || G.phase === 'training') && ball.owner === G.controlled) doShoot(G.controlled, Math.max(0.25, G.charge));
  G.charging = false; G.charge = 0;
});
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  audio();
  if (e.repeat) { keys.add(k === ' ' ? 'space' : k); return; }
  keys.add(k === ' ' ? 'space' : k);
  if (k === 'shift') keys.add('shift');
  if (G.phase === 'menu') {
    if (k === '1' || k === '2' || k === '3') G.diff = Number(k) - 1;
    if (k === 'enter') startMatch();
    if (k === 'w') G.weather = (G.weather + 1) % 3;
    if (k === 'l') G.matchLen = G.matchLen === 60 ? 120 : G.matchLen === 120 ? 240 : 60;
    if (k === 'f') setFormation(G.formation + 1, true);
    if (k === 'g') { G.returnPhase = 'menu'; G.phase = 'season'; }
    if (k === 'd') startTraining();
    if (k === 'n') { G.kickoff = G.kickoff === 'night' ? 'dusk' : 'night'; say(`Kickoff time: ${G.kickoff}.`); }
    if (k === 'k') { // cycle through unlocked kits only
      for (let step = 1; step <= KITS.length; step++) {
        const next = (G.kit + step) % KITS.length;
        if (kitUnlocked(next)) { G.kit = next; applyKit(); break; }
      }
    }
    return;
  }
  if (G.phase === 'halftime') {
    if (k === '1' || k === '2' || k === '3') chooseTalk(Number(k) - 1);
    return;
  }
  if (G.phase === 'season') {
    if (k === 'escape' || k === 'enter' || k === 'g') G.phase = G.returnPhase;
    if (k === '1' || k === '2' || k === '3') signScout(Number(k) - 1);
    if (k === 'u') upgradeStadium();
    if (k === 'n') G.kickoff = G.kickoff === 'night' ? 'dusk' : 'night';
    if (k === 'd') startTraining();
    return;
  }
  if (G.phase === 'training') {
    if (k === 'escape' || k === 'enter') { exitTraining(); return; }
    if (k === ' ' && ball.owner === G.controlled) { G.charging = true; G.charge = 0; }
    return;
  }
  if (G.phase === 'setpiece' && G.setRoutine === 'pick' && (k === '1' || k === '2' || k === '3')) {
    executeRoutine(Number(k) - 1); return;
  }
  if (G.phase === 'fulltime') {
    if (k === '1' || k === '2' || k === '3') pressAnswer(Number(k) - 1);
    if (k === 'g') { G.returnPhase = 'fulltime'; G.phase = 'season'; }
    if (k === 'enter' || k === 'r') advanceCup();
    return;
  }
  if (G.phase === 'shootout' && k === ' ') { takeKick(); return; }
  if (k === 'p') { if (G.phase === 'paused') G.phase = G.prevPhase; else if (G.phase === 'play') { G.prevPhase = 'play'; G.phase = 'paused'; } return; }
  if (k === 'm') { G.muted = !G.muted; if (crowdGain) crowdGain.gain.value = G.muted ? 0 : 0.05; return; }
  if (k === 't') G.showStats = !G.showStats;
  /* W is move-up in play; weather toggles from the menu */
  if (k === 'r' && G.phase !== 'menu') startMatch();
  if (G.phase !== 'play') return;
  if (k === ' ' && ball.owner === G.controlled) { G.charging = true; G.charge = 0; }
  if (k === 'x' && ball.owner === G.controlled) doPass(G.controlled, false);
  if (k === 'c' && ball.owner === G.controlled) doPass(G.controlled, true);
  if (k === 'z') doTackle(G.controlled);
  if (k === 'q' || k === 'tab') switchControlled(false);
  if (k === 'f') setFormation(G.formation + 1);
  if (k === 'b') makeSubstitution();
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k === ' ' ? 'space' : k);
  if (k === ' ' && G.charging) {
    if ((G.phase === 'play' || G.phase === 'training') && ball.owner === G.controlled) doShoot(G.controlled, Math.max(0.25, G.charge));
    G.charging = false; G.charge = 0;
  }
});
window.addEventListener('blur', () => keys.clear());

// ---------- screenshot staging (?shot=cover|goal|shootout|fulltime) ----------
function place(team, idx, x, y, face) {
  const p = teamPlayers(team)[idx];
  p.x = x; p.y = y; p.vx = p.vy = 0; p.moving = 130; p.run = idx * 1.7 + team;
  if (face) p.face = face;
  return p;
}
function stageShot(name) {
  G.frozen = true; G.shotMode = name;
  G.stage = 2; applyStage(); // the final, vs Embervale
  G.cupResults = [
    { opp: 'STO', score: [2, 0], pens: null, won: true },
    { opp: 'KES', score: [1, 1], pens: [4, 2], won: true },
  ];
  G.stats = freshStats();
  G.stats.poss = [58, 42]; G.stats.shots = [11, 8]; G.stats.onTarget = [6, 4];
  G.stats.passes = [142, 118]; G.stats.tackles = [9, 11]; G.stats.corners = [5, 3];
  G.stats.fouls = [4, 6]; G.stats.saves = [3, 5]; G.stats.xg = [2.14, 1.08];
  G.momentum = Array.from({ length: 64 }, (_, i) =>
    Math.sin(i / 6.5) * 0.85 + (i > 40 ? 0.75 : 0) - (i > 25 && i < 34 ? 0.9 : 0) + (i > 56 ? 0.5 : 0));
  G.commentary = [];
  G.players = [];
  resetPositions(0);
  const evs = [ // goals, assists, shots, passes, tackles, saves, touches
    [0, 0, 0, 18, 0, 3, 22], [0, 0, 1, 24, 3, 0, 30], [0, 1, 0, 21, 4, 0, 28],
    [0, 1, 2, 31, 2, 0, 38], [1, 1, 3, 29, 1, 0, 41], [2, 0, 5, 14, 0, 0, 34],
  ];
  teamPlayers(0).forEach((pl, i) => { pl.ev = { goals: evs[i][0], assists: evs[i][1], shots: evs[i][2], passes: evs[i][3], tackles: evs[i][4], saves: evs[i][5], touches: evs[i][6] }; });
  // v3 staged state: Attack shape, Retro kit, cup meta, manager history
  G.formation = 2; G.formationChanges = 1; G.kit = 3; applyKit();
  G.morale = 1; G.teamTalk = 'RALLY'; G.halftimeDone = true;
  G.bench = [{ num: 17, role: 'DF', name: 'K. Byrne', note: 'No-nonsense stopper' }];
  G.subsLeft = 1;
  G.cupGoals = { 'L. Marchetti': 5, 'E. Salazar': 3, 'S. Adeyemi': 3, 'V. Sokolov': 2, 'T. Nakamura': 1 };
  G.cupAssists = { 'S. Adeyemi': 3, 'T. Nakamura': 2 };
  G.cleanSheets = { 'M. Okafor': 1 };
  G.achievements = ['first-blood', 'brace', 'comeback', 'clean-sheet', 'super-sub', 'tactician', 'shootout-hero'];
  teamPlayers(0).forEach((pl, i) => { pl.fatigue = [0.18, 0.72, 0.58, 0.64, 0.47, 0.39][i]; pl.stamina = 0.86 - i * 0.05; });
  const subIn = teamPlayers(0)[3]; // F. Osei came on and scored in the semi
  subIn.num = 12; subIn.name = 'F. Osei'; subIn.isSub = true; subIn.fatigue = 0.22;
  const scorers3 = [{ team: 0, name: 'L. Marchetti', minute: 23 }, { team: 1, name: 'E. Salazar', minute: 51 }, { team: 0, name: 'S. Adeyemi', minute: 67 }];
  // v4 staged season: top of the league, upgraded ground, heat + pass network
  G.stadium = 3; G.kickoff = 'night'; G.budget = 58; G.fans = 91; G.board = 84; G.drillBest = 650;
  G.league = freshLeague();
  const staged = { HAR: [7, 6, 1, 0, 17, 6], EMB: [7, 5, 1, 1, 15, 8], KES: [7, 4, 1, 2, 11, 9], NOR: [7, 3, 2, 2, 9, 9], STO: [7, 2, 2, 3, 8, 11], MIL: [7, 2, 1, 4, 7, 12], POR: [7, 1, 2, 4, 6, 14], ASH: [7, 0, 2, 5, 4, 15] };
  G.league.forEach((t) => { const [pp, ww, dd, ll, gf, ga] = staged[t.short]; Object.assign(t, { p: pp, w: ww, d: dd, l: ll, gf, ga, pts: ww * 3 + dd, form: t.short === 'HAR' ? ['W', 'W', 'D', 'W', 'W'] : ['W', 'L', 'D', 'W', 'L'] }); });
  G.seasonResults = ['HAR 2–0 STO (quarter-final)', 'HAR 1–1 KES (semi-final)', 'EMB 3–1 NOR'];
  G.heat = Array.from({ length: 16 * 8 }, (_, i) => {
    const hx = i % 16, hy = Math.floor(i / 16);
    return Math.max(0, Math.round(20 * Math.exp(-(((hx - 11) ** 2) / 14 + ((hy - 3.5) ** 2) / 5)) + 9 * Math.exp(-(((hx - 5) ** 2) / 10 + ((hy - 4) ** 2) / 6))));
  });
  G.passLinks = { '3-4': 7, '4-5': 6, '3-5': 4, '1-3': 5, '2-4': 4, '0-1': 3, '1-2': 3, '2-3': 2 };
  teamPlayers(1)[3].yellow = 1; // Petrides booked
  teamPlayers(0)[2].injured = 1; // Duarte limping, physio cross showing
  G.scouted = ['R. Castellanos'];
  G.signed = [{ num: 21, role: 'FW', name: 'R. Castellanos', note: 'Wonderkid striker', attrs: SCOUT_TARGETS[0].attrs }];
  if (name === 'cover') {
    G.phase = 'play'; G.score = [2, 1]; G.scorers = scorers3;
    G.matchT = MATCH_SECONDS * (78.4 / 90);
    place(0, 0, 150, 358, 1); place(0, 1, 330, 240, 1); place(0, 2, 350, 486, 1);
    place(0, 3, 560, 262, 1); place(0, 4, 620, 452, 1);
    const fw = place(0, 5, 884, 336, 1);
    place(1, 0, 1146, 352, -1); place(1, 1, 986, 252, -1); place(1, 2, 1006, 470, -1);
    place(1, 3, 760, 300, -1); place(1, 4, 700, 438, -1); place(1, 5, 470, 366, -1);
    ball.owner = fw; ball.x = 906; ball.y = 350; ball.lastTouch = 0;
    G.controlled = fw; G.aim = { x: 1176, y: 318 };
    G.passTarget = teamPlayers(0)[4];
    G.charging = true; G.charge = 0.72;
    G.subBoard = { out: '8 T. Nakamura', inn: '12 F. Osei', t: 99 };
    G.toasts = [{ icon: '♟', title: 'ACHIEVEMENT · Tactician', desc: 'Win after changing shape', t: 4.2 }];
    say('The switch to 1-2-2 Attack has Embervale pinned back!');
    say('78 minutes gone, Harborlight lead the final 2–1. Osei fresh off the bench.');
    say('Marchetti driving at the box — Golden Boot leader, one more settles it!');
    say('Look at that pass network, Mara — Adeyemi is running this final.');
    G.tickerX = 60;
  } else if (name === 'goal') {
    G.phase = 'goal'; G.score = [3, 1];
    G.scorers = [...scorers3, { team: 0, name: 'L. Marchetti', minute: 79 }];
    G.matchT = MATCH_SECONDS * (79.1 / 90);
    place(0, 0, 150, 358, 1); place(0, 1, 360, 250, 1); place(0, 2, 380, 480, 1);
    place(0, 3, 796, 404, 1).celebrate = 2; place(0, 4, 848, 432, 1).celebrate = 2;
    const fw = place(0, 5, 724, 348, 1); fw.celebrate = 2;
    G.celebration = 'KNEE-SLIDE · L. Marchetti';
    place(1, 0, 1128, 404, -1).dive = 0.4; teamPlayers(1)[0].diveDir = 1;
    place(1, 1, 980, 240, -1); place(1, 2, 1000, 478, -1);
    place(1, 3, 790, 330, -1); place(1, 4, 730, 440, -1); place(1, 5, 500, 360, -1);
    ball.owner = null; ball.x = P.r + 14; ball.y = 322; ball.vx = ball.vy = 0;
    G.trail = Array.from({ length: 26 }, (_, i) => {
      const k = i / 25;
      return { x: 902 + k * 288, y: 352 - Math.sin(k * 2.4) * 34 - k * 12 };
    });
    G.controlled = fw; G.lastScorer = fw;
    G.varCheck = { team: 0, lineX: 1032, margin: 1.8, verdict: 'GOAL STANDS' };
    G.banner = 'GOAL!'; G.bannerSub = "L. Marchetti · HAR 3–1 EMB · 79'"; G.bannerT = 99;
    G.crowdJump = 99;
    rng = mulberry32(777); spawnConfetti(150); spawnCannons();
    for (const c of G.confetti) c.y = rr(120, 520);
    say('Marchetti bends it beyond Varga — Harborlight 3–1 up!');
    say('VAR check: 1.8 m onside. Goal stands — his fifth of the cup!');
    say('Eleven minutes from the trophy now. The away end is bouncing.');
  } else if (name === 'shootout') {
    G.score = [2, 2];
    G.scorers = [{ team: 0, name: 'L. Marchetti', minute: 23 }, { team: 1, name: 'E. Salazar', minute: 51 },
      { team: 0, name: 'S. Adeyemi', minute: 67 }, { team: 1, name: 'N. Kowalski', minute: 88 }];
    G.matchT = MATCH_SECONDS;
    startShootout();
    const so = G.shootout;
    so.kicks = [['G', 'G', 'X'], ['G', 'X', 'G']]; so.score = [2, 2]; so.round = 4; so.turn = 0;
    setupKick();
    G.aim = { x: P.r - 6, y: P.cy - 42 };
    G.commentary = [];
    say('Kowalski levelled it on 88 — the final goes to penalties!');
    say('Three rounds each: 2–2. Golden Boot leader Marchetti steps up.');
    say('Varga bounces on his line. Pressure meter in the red…');
    G.crowdJump = 99;
  } else if (name === 'fulltime') {
    G.phase = 'fulltime'; G.score = [3, 1];
    G.scorers = [...scorers3, { team: 0, name: 'L. Marchetti', minute: 79 }];
    G.matchT = MATCH_SECONDS;
    G.cupResults[2] = { opp: 'EMB', score: [3, 1], pens: null, won: true };
    G.press = { done: true, choice: 'Praise the fans', gate: 20, prize: 26 };
    G.achievements = ACHIEVEMENTS.map((a) => a.id);
    G.cupGoals['L. Marchetti'] = 6;
    place(0, 0, 170, 330, 1); place(0, 1, 300, 470, 1); place(0, 2, 240, 250, 1);
    place(0, 3, 430, 520, 1); place(0, 4, 980, 500, 1);
    const fw = place(0, 5, 1050, 250, 1); fw.celebrate = 2;
    place(1, 0, 1130, 380, -1); place(1, 1, 1020, 470, -1); place(1, 2, 960, 230, -1);
    place(1, 3, 260, 520, -1); place(1, 4, 330, 200, -1); place(1, 5, 180, 440, -1);
    ball.owner = null; ball.x = P.cx; ball.y = P.cy + 120; ball.vx = ball.vy = 0;
    G.controlled = fw; G.crowdJump = 99;
    rng = mulberry32(999); spawnConfetti(170); spawnCannons();
    for (const c of G.confetti) c.y = rr(110, 560);
    say('Full time! Harborlight lift the Floodlight trophy, 3–1.');
    say('Marchetti: Golden Boot with six, man of the match in the final.');
    say('Cabinet complete — every achievement earned under the lights.');
  }
  render();
  window.__shotReady = true;
}

// ---------- boot + loop ----------
applyStage(); applyKit();
G.bench = BENCH.map(([num, role, name, note]) => ({ num, role, name, note }));
G.stats = freshStats();
resetPositions(0);
G.phase = 'menu';
say('Welcome to the Floodlight Cup — Harborlight in teal, three ties to the trophy.');
say('Quarter-final first: Stonebridge in red. Level at full time means penalties.');
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (G.phase !== 'paused') update(dt);
  render();
  requestAnimationFrame(frame);
}
const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);

window.__floodlight = {
  G, ball, startMatch, clockText,
  debug: {
    setClock(sec) { G.matchT = sec; },
    giveBall() { ball.owner = G.controlled; ball.x = G.controlled.x + 18; ball.y = G.controlled.y + 12; },
    teleport(x, y) { G.controlled.x = x; G.controlled.y = y; },
    startShootout, advanceCup, rating, setFormation, makeSubstitution, chooseTalk, startHalftime,
    signScout, upgradeStadium, startTraining, exitTraining, executeRoutine, pressAnswer, leaguePos, setPiece,
  },
};
