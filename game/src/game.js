// Floodlight Final — a one-night 6-a-side cup final under the lights.
// Original teams, kits, players and slogans. Canvas 1280x720, zero network,
// WebAudio-synthesized sound. You are Harborlight (teal, attacking right);
// Embervale (amber) are run by the AI. A match lasts two real minutes and
// the clock runs to 90:00, then the whistle goes and the trophy comes out.
//
// Controls: WASD/arrows move · Shift sprint (stamina) · hold Space charged
// shot (mouse aims) · X pass · C through-ball · Z tackle/pressure ·
// Q/Tab switch player · mouse marker aims passes and shots · T stats ·
// W rain toggle · P pause · M mute · R restart · 1/2/3 difficulty.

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
const MATCH_SECONDS = 120; // two real minutes = 90 match minutes

const TEAMS = [
  { name: 'Harborlight', short: 'HAR', kit: '#0e7c86', kit2: '#e8f6f7', shorts: '#083b4c', socks: '#0e7c86', trim: '#ffd166' },
  { name: 'Embervale', short: 'EMB', kit: '#f2a007', kit2: '#1c1c22', shorts: '#1c1c22', socks: '#f2a007', trim: '#fff3d6' },
];
const ROSTER = [
  [1, 'GK', 'M. Okafor'], [4, 'DF', 'J. Lindqvist'], [5, 'DF', 'R. Duarte'],
  [8, 'MF', 'T. Nakamura'], [10, 'MF', 'S. Adeyemi'], [9, 'FW', 'L. Marchetti'],
];
const ROSTER_B = [
  [1, 'GK', 'P. Varga'], [3, 'DF', 'D. Osei'], [6, 'DF', 'K. Brennan'],
  [7, 'MF', 'A. Petrides'], [11, 'MF', 'N. Kowalski'], [19, 'FW', 'E. Salazar'],
];
// formation anchors: u along own-goal -> opponent-goal, v across (-1..1)
const FORM = [[0.035, 0], [0.24, -0.46], [0.24, 0.46], [0.47, -0.32], [0.47, 0.32], [0.7, 0]];
const SKINS = ['#f2c79b', '#e0a878', '#b97a4e', '#8a5a34', '#6b4226', '#f7d7b5'];
const HAIRS = ['#201612', '#3a2415', '#0d0d0d', '#6e4a1f', '#222', '#4a2c14'];
const DIFFS = [
  { name: 'Amateur', aiSpeed: 0.86, react: 0.55, tackle: 0.3, gk: 0.45 },
  { name: 'Pro', aiSpeed: 0.97, react: 0.8, tackle: 0.48, gk: 0.62 },
  { name: 'Legend', aiSpeed: 1.08, react: 1.05, tackle: 0.66, gk: 0.78 },
];
const ADS = ['DRINK MOONFIZZ', 'FLY KESTREL AIR', 'TURBO SOCKS', 'NOODLE & CO', 'FLOODLIGHT FINAL', 'GLOWWORM LAMPS', 'PICKLE POWER', 'STARLIGHT INN'];

const G = {
  phase: 'menu', // menu | play | goal | setpiece | fulltime | paused
  prevPhase: 'play',
  diff: 1, rain: false, muted: false, showStats: false,
  t: 0, matchT: 0, score: [0, 0], scorers: [],
  players: [], controlled: null, charge: 0, charging: false,
  banner: '', bannerSub: '', bannerT: 0, setpiece: null, setT: 0,
  stats: null, commentary: [], tickerX: 0, confetti: [], crowdJump: 0,
  lastScorer: null, kickoffTeam: 0, frozen: false, shotMode: null,
  passTarget: null, aim: { x: P.r - 40, y: P.cy }, shake: 0,
};
const ball = { x: P.cx, y: P.cy, vx: 0, vy: 0, owner: null, lastTouch: 0, spin: 0, receiver: null, shotBy: null, looseT: 0 };

function freshStats() {
  return { poss: [0, 0], shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], fouls: [0, 0], corners: [0, 0], saves: [0, 0] };
}
function anchor(team, i) {
  const [u, v] = FORM[i];
  const x = team === 0 ? P.x + u * P.w : P.r - u * P.w;
  return { x, y: P.cy + v * (P.h / 2 - 34) };
}
function makePlayers() {
  G.players = [];
  for (let team = 0; team < 2; team++) {
    const roster = team === 0 ? ROSTER : ROSTER_B;
    roster.forEach(([num, role, name], i) => {
      const a = anchor(team, i);
      G.players.push({
        team, idx: i, num, role, name, x: a.x, y: a.y, vx: 0, vy: 0,
        face: team === 0 ? 1 : -1, run: rr(0, 6), stamina: 1,
        skin: SKINS[(i + team * 3) % SKINS.length], hair: HAIRS[(i * 2 + team) % HAIRS.length],
        think: rr(0, 0.4), tx: a.x, ty: a.y, dive: 0, diveDir: 0, lunge: 0, cool: 0, celebrate: 0,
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
function say(line) { G.commentary.push(line); if (G.commentary.length > 14) G.commentary.shift(); }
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
  rng = mulberry32(seed + (G.diff * 7919));
  G.score = [0, 0]; G.scorers = []; G.stats = freshStats();
  G.matchT = 0; G.commentary = []; G.confetti = [];
  say('Welcome to the Floodlight Final — Harborlight in teal, Embervale in amber.');
  say('One night, one trophy. Two minutes on the wall clock, ninety on the board.');
  resetPositions(0);
  G.phase = 'play'; sfx.whistle(1);
  announce('Kickoff. Harborlight to play.');
}
function endMatch() {
  G.phase = 'fulltime'; sfx.whistle(3); sfx.cheer(); G.crowdJump = 3;
  spawnConfetti(160);
  const [a, b] = G.score;
  say(a === b ? 'Full time — honours even, the trophy is shared under the lights.' :
    `Full time! ${TEAMS[a > b ? 0 : 1].name} lift the Floodlight trophy, ${a}–${b}.`);
  announce(`Full time. Harborlight ${a}, Embervale ${b}.`);
}
function spawnConfetti(n) {
  const cols = ['#ffd166', '#0e7c86', '#f2a007', '#e8f6f7', '#ef476f', '#8ecae6'];
  for (let i = 0; i < n; i++) G.confetti.push({
    x: rr(P.x, P.r), y: rr(-30, P.y + 60), vx: rr(-26, 26), vy: rr(38, 105),
    rot: rr(0, 6.28), vr: rr(-4, 4), c: cols[i % cols.length], s: rr(4, 8),
  });
}
function goalScored(team, scorer) {
  G.score[team]++;
  const minute = Math.max(1, Math.round((G.matchT / MATCH_SECONDS) * 90));
  G.scorers.push({ team, name: scorer ? scorer.name : 'Unknown', minute });
  G.lastScorer = scorer;
  G.phase = 'goal'; G.bannerT = 2.6; G.crowdJump = 2.6; G.shake = 5;
  G.banner = 'GOAL!';
  G.bannerSub = `${scorer ? scorer.name : ''} · ${TEAMS[0].short} ${G.score[0]}–${G.score[1]} ${TEAMS[1].short} · ${minute}'`;
  ball.owner = null; ball.vx *= 0.25; ball.vy *= 0.25;
  if (scorer) scorer.celebrate = 2.6;
  spawnConfetti(130); sfx.cheer(); sfx.whistle(1);
  say(`GOAL! ${scorer ? scorer.name : 'A finish'} for ${TEAMS[team].name} — ${G.score[0]}–${G.score[1]} on ${minute} minutes!`);
  announce(`Goal for ${TEAMS[team].name}. Score ${G.score[0]} to ${G.score[1]}.`);
}
function setPiece(kind, team, x, y, note) {
  G.phase = 'setpiece'; G.setT = 1.35;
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
  say(note + '.');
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
  const mates = teamPlayers(p.team).filter((m) => m !== p && m.role !== 'GK');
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
  G.stats.passes[p.team]++;
  kickBall(p, tx, ty, clamp(d * 2.1, 300, 640), through ? 'through' : 'pass');
  if (through) say(`${p.name} slides it through for ${target.name}!`);
}
function doShoot(p, power) {
  const gx = goalX(p.team);
  let tx = gx, ty = P.cy + rr(-GOAL_HALF + 12, GOAL_HALF - 12);
  if (p.team === 0 && Math.abs(G.aim.x - gx) < 260) { tx = gx; ty = clamp(G.aim.y, P.cy - GOAL_HALF - 26, P.cy + GOAL_HALF + 26); }
  const spread = (1 - power) * 26 + (power > 0.92 ? 34 : 0);
  ty += rr(-spread, spread);
  G.stats.shots[p.team]++;
  if (Math.abs(ty - P.cy) < GOAL_HALF) G.stats.onTarget[p.team]++;
  kickBall(p, tx, ty, 520 + power * 460, 'shot');
  say(`${p.name} lets fly${power > 0.8 ? ' — a thunderbolt' : ''}!`);
}
function doTackle(p) {
  if (p.cool > 0) return;
  p.cool = 0.85; p.lunge = 0.28;
  const carrier = ball.owner;
  sfx.tackle();
  if (!carrier || carrier.team === p.team) return;
  const d = dist(p, carrier);
  const base = p.team === 0 ? 0.62 : DIFFS[G.diff].tackle;
  if (d < 46 && rng() < base + (46 - d) / 160) {
    ball.owner = p; ball.lastTouch = p.team; ball.receiver = null;
    G.stats.tackles[p.team]++;
    if (p.team === 0) G.controlled = p;
    say(`${p.name} wins it cleanly for ${TEAMS[p.team].name}.`);
  } else if (d < 40 && rng() < 0.34) {
    G.stats.fouls[p.team]++; sfx.whistle(1);
    say(`Foul by ${p.name} — free kick to ${TEAMS[carrier.team].name}.`);
    setPiece('free-kick', carrier.team, carrier.x, carrier.y, `Free kick · ${TEAMS[carrier.team].name}`);
  }
}
function switchControlled(silent) {
  const mates = teamPlayers(0).filter((p) => p.role !== 'GK');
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
    const mates = teamPlayers(p.team).filter((m) => m.role !== 'GK');
    const closest = mates.sort((m, n) => dist(m, ball) - dist(n, ball))[0];
    if (closest === p && !(p.team === 0 && p === G.controlled)) return { tx: ball.x, ty: ball.y, speed: 250 * diff.aiSpeed };
  }
  if (oppBall) {
    const mates = teamPlayers(p.team).filter((m) => m.role !== 'GK');
    const sorted = mates.sort((m, n) => dist(m, carrier) - dist(n, carrier));
    if (sorted[0] === p) { // press
      if (dist(p, carrier) < 44 && p.cool <= 0 && rng() < diff.react) doTackle(p);
      return { tx: carrier.x, ty: carrier.y, speed: 244 * diff.aiSpeed };
    }
    if (sorted[1] === p) { tx = (carrier.x + a.x) / 2; ty = (carrier.y + a.y) / 2; }
  }
  if (myBall) { // make a run / spread
    const dir = p.team === 0 ? 1 : -1;
    tx = a.x + shift + dir * (p.role === 'FW' ? 120 : 62);
    ty = a.y + (p.idx % 2 ? -46 : 46);
  }
  return { tx: clamp(tx, P.x + 18, P.r - 18), ty: clamp(ty, P.y + 22, P.b - 22), speed: (p.team === 0 ? 205 : 222 * diff.aiSpeed) };
}
function updatePlayer(p, dt) {
  p.cool = Math.max(0, p.cool - dt);
  p.lunge = Math.max(0, p.lunge - dt);
  p.dive = Math.max(0, p.dive - dt);
  p.celebrate = Math.max(0, p.celebrate - dt);
  const isHuman = p.team === 0 && p === G.controlled && G.phase === 'play';
  if (isHuman) {
    const v = inputVec();
    const sprint = (keys.has('shift')) && p.stamina > 0.02 && (v.x || v.y);
    const speed = sprint ? 322 : 232;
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
    moveToward(p, p.tx, p.ty, p.planSpeed || 200, dt);
    p.stamina = clamp(p.stamina + dt * 0.1, 0, 1);
  } else { p.vx *= 0.86; p.vy *= 0.86; }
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
  const fric = G.rain ? 0.55 : 0.42;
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
      if (Math.abs(ball.y - gk.y) < 74 * reach + 16 && rng() < 0.82) {
        G.stats.saves[gk.team]++;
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
      if (p.role === 'GK') continue;
      const reach = ball.receiver === p ? 30 : 21;
      if (dist(p, ball) < reach && (speed < 430 || ball.receiver === p)) {
        ball.owner = p; ball.receiver = null; ball.lastTouch = p.team;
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
  if (G.frozen) return;
  if (G.phase === 'play') {
    G.matchT += dt;
    if (G.matchT >= MATCH_SECONDS) { G.matchT = MATCH_SECONDS; endMatch(); return; }
    if (G.charging && ball.owner === G.controlled) G.charge = clamp(G.charge + dt * 1.5, 0, 1);
    // auto-switch hint: controlled follows carrier
    if (ball.owner && ball.owner.team === 0) G.controlled = ball.owner;
  }
  if (G.phase === 'goal') {
    G.bannerT -= dt;
    if (G.bannerT <= 0) { resetPositions(1 - (G.lastScorer ? G.lastScorer.team : 0)); G.phase = 'play'; sfx.whistle(1); say('Back to the centre circle we go.'); }
  }
  if (G.phase === 'setpiece') {
    G.setT -= dt; G.bannerT = Math.max(0, G.bannerT - dt);
    if (G.setT <= 0) {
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
    const mates = teamPlayers(0).filter((m) => m !== G.controlled && m.role !== 'GK');
    G.passTarget = mates.sort((a, b) => dist(a, G.aim) - dist(b, G.aim))[0] || null;
  }
}

// ---------- rendering ----------
const crowdRng = mulberry32(4242);
const CROWD = [];
for (let row = 0; row < 5; row++) for (let i = 0; i < 190; i++) {
  CROWD.push({ x: 14 + i * 6.6 + crowdRng() * 3, y: 16 + row * 13 + crowdRng() * 4, c: ['#ffd166', '#0e7c86', '#f2a007', '#e8e8f0', '#ef476f', '#8ecae6', '#cdb4db'][Math.floor(crowdRng() * 7)], ph: crowdRng() * 6.28 });
}
const GRASS_NOISE = [];
for (let i = 0; i < 900; i++) GRASS_NOISE.push({ x: P.x + crowdRng() * P.w, y: P.y + crowdRng() * P.h, a: crowdRng() * 0.16 });
function rr2(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function drawStadium() {
  const sky = ctx.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, '#0a1230'); sky.addColorStop(1, '#1b2a52');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 132);
  // stands
  ctx.fillStyle = '#232c47'; ctx.fillRect(0, 8, W, 82);
  ctx.fillStyle = '#2c3757'; ctx.fillRect(0, 8, W, 10);
  for (const c of CROWD) {
    const jump = G.crowdJump > 0 ? Math.abs(Math.sin(G.t * 9 + c.ph)) * 5 : Math.sin(G.t * 1.6 + c.ph) * 0.8;
    ctx.fillStyle = c.c;
    ctx.beginPath(); ctx.arc(c.x, c.y - jump, 2.6, 0, 6.29); ctx.fill();
    ctx.fillRect(c.x - 2.4, c.y - jump + 2.4, 4.8, 4.6);
  }
  // banners in the stand
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,59,76,0.92)'; rr2(300, 34, 250, 30, 4); ctx.fill();
  ctx.fillStyle = '#e8f6f7'; ctx.fillText('HARBORLIGHT · EST. 1962', 425, 55);
  ctx.fillStyle = 'rgba(28,28,34,0.92)'; rr2(730, 34, 250, 30, 4); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.fillText('EMBERVALE · THE FORGE', 855, 55);
  // floodlight pylons + glow
  for (const fx of [70, 1210]) {
    ctx.strokeStyle = '#39466b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(fx, 96); ctx.lineTo(fx, 26); ctx.stroke();
    const glow = ctx.createRadialGradient(fx, 22, 4, fx, 22, 150);
    glow.addColorStop(0, 'rgba(255,244,200,0.5)'); glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(fx, 22, 150, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#101830'; rr2(fx - 26, 6, 52, 30, 4); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(fx - 18 + i * 12, 15 + r * 13, 4.4, 0, 6.29); ctx.fill(); }
    const cone = ctx.createLinearGradient(fx, 30, fx < 640 ? 480 : 800, 420);
    cone.addColorStop(0, 'rgba(255,244,200,0.10)'); cone.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(fx, 30); ctx.lineTo(fx < 640 ? 620 : 660, 600); ctx.lineTo(fx < 640 ? 60 : 1220, 600); ctx.closePath(); ctx.fill();
  }
  // ad boards top + bottom
  drawBoards(96); drawBoards(592);
  ctx.fillStyle = '#0d1526'; ctx.fillRect(0, 628, W, H - 628);
}
function drawBoards(y) {
  const bw = W / ADS.length;
  ADS.forEach((ad, i) => {
    ctx.fillStyle = ['#0e7c86', '#f2a007', '#ef476f', '#1b2a52'][i % 4];
    ctx.fillRect(i * bw + 1, y, bw - 2, 30);
    ctx.fillStyle = i % 4 === 1 ? '#1c1c22' : '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ad, i * bw + bw / 2, y + 20);
  });
}
function drawPitch() {
  // surround apron
  ctx.fillStyle = '#14532d'; ctx.fillRect(0, 126, W, 472);
  const stripes = 14, sw = P.w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#1e7a3c' : '#238a44';
    ctx.fillRect(P.x + i * sw, P.y, sw + 1, P.h);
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
  if (G.rain) {
    ctx.strokeStyle = 'rgba(180,210,255,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 97 + G.t * 340) % W, y = (i * 61 + G.t * 520) % 640;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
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
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(x, p.y + 17, 13, 4.6, 0, 0, 6.29); ctx.fill();
  if (p === G.controlled && G.phase !== 'menu') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(x, p.y + 17, 17 + Math.sin(G.t * 6) * 1.6, 6.4, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(x, y - 44 - bob); ctx.lineTo(x - 6, y - 54 - bob); ctx.lineTo(x + 6, y - 54 - bob); ctx.fill();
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
  if (p.team === 0) { ctx.fillRect(x - 9.4, shY + 7, 18.8, 5); }
  else { ctx.beginPath(); ctx.moveTo(x - 10, shY + 20); ctx.lineTo(x + 2, shY); ctx.lineTo(x + 10, shY); ctx.lineTo(x - 2, shY + 20); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = p.team === 0 ? '#083b4c' : '#ffd166';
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
  if (ball.owner === p) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillText(p.name, x, y - 34 - bob);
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
function drawHUD() {
  // scorebug — always on screen
  ctx.fillStyle = 'rgba(8,14,30,0.88)'; rr2(18, 96, 330, 46, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 1.6; rr2(18, 96, 330, 46, 8); ctx.stroke();
  ctx.fillStyle = TEAMS[0].kit; ctx.fillRect(28, 108, 16, 22);
  ctx.fillStyle = TEAMS[1].kit; ctx.fillRect(196, 108, 16, 22);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`${TEAMS[0].short} ${G.score[0]}–${G.score[1]} ${TEAMS[1].short}`, 52, 128);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 21px ui-monospace, monospace';
  ctx.fillText(clockText(), 268, 128);
  ctx.fillStyle = 'rgba(8,14,30,0.88)'; rr2(1026, 96, 236, 46, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.6)'; rr2(1026, 96, 236, 46, 8); ctx.stroke();
  const poss = G.stats ? (G.stats.poss[0] + G.stats.poss[1] || 1) : 1;
  const possPct = G.stats ? Math.round((G.stats.poss[0] / poss) * 100) : 50;
  ctx.fillStyle = '#fff'; ctx.font = '600 12.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`Possession ${possPct}%–${100 - possPct}%`, 1040, 115);
  ctx.fillStyle = TEAMS[0].kit; ctx.fillRect(1040, 122, 208 * possPct / 100, 7);
  ctx.fillStyle = TEAMS[1].kit; ctx.fillRect(1040 + 208 * possPct / 100, 122, 208 * (100 - possPct) / 100, 7);
  // bottom bar: controlled player, stamina, charge, controls hint, ticker
  ctx.fillStyle = '#0d1526'; ctx.fillRect(0, 628, W, 92);
  const cp = G.controlled;
  if (cp) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`#${cp.num} ${cp.name} · ${cp.role}`, 22, 654);
    ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('STAMINA', 22, 672);
    ctx.fillStyle = '#26314f'; rr2(86, 663, 150, 10, 5); ctx.fill();
    ctx.fillStyle = cp.stamina > 0.3 ? '#7bd88a' : '#ef476f'; rr2(86, 663, 150 * cp.stamina, 10, 5); ctx.fill();
    if (G.charging) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('SHOT POWER', 22, 694);
      ctx.fillStyle = '#26314f'; rr2(106, 685, 150, 10, 5); ctx.fill();
      ctx.fillStyle = G.charge > 0.9 ? '#ef476f' : '#ffd166'; rr2(106, 685, 150 * G.charge, 10, 5); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.font = '600 12.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('WASD move · Shift sprint · hold Space shoot · X pass · C through-ball · Z tackle · Q switch · mouse aims · T stats', 770, 654);
  // commentary ticker
  ctx.save(); rr2(330, 668, 922, 34, 7); ctx.clip();
  ctx.fillStyle = 'rgba(20,30,58,0.95)'; ctx.fillRect(330, 668, 922, 34);
  ctx.textAlign = 'left';
  const text = G.commentary.slice(-4).join('   +++   ') || 'The Floodlight Final is under way.';
  ctx.font = '600 14.5px system-ui, sans-serif'; ctx.fillStyle = '#eef3ff';
  const tw = ctx.measureText(text).width;
  const off = 392 - (G.tickerX % (tw + 500));
  ctx.fillText(text, off, 690);
  if (off + tw < 392) ctx.fillText(text, off + tw + 500, 690);
  ctx.fillStyle = '#ef476f'; rr2(338, 675, 46, 20, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('LIVE', 347, 689);
  ctx.restore();
  // aim marker + pass/shot guide
  if (G.phase === 'play' && ball.owner === G.controlled) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(G.aim.x, G.aim.y, 10, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(G.aim.x - 15, G.aim.y); ctx.lineTo(G.aim.x - 5, G.aim.y);
    ctx.moveTo(G.aim.x + 5, G.aim.y); ctx.lineTo(G.aim.x + 15, G.aim.y);
    ctx.moveTo(G.aim.x, G.aim.y - 15); ctx.lineTo(G.aim.x, G.aim.y - 5);
    ctx.moveTo(G.aim.x, G.aim.y + 5); ctx.lineTo(G.aim.x, G.aim.y + 15); ctx.stroke();
    if (G.passTarget) {
      ctx.strokeStyle = 'rgba(142,202,230,0.55)'; ctx.setLineDash([6, 7]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(G.passTarget.x, G.passTarget.y + 10); ctx.stroke(); ctx.setLineDash([]);
    }
    if (G.charging) {
      ctx.strokeStyle = 'rgba(239,71,111,0.8)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(P.r, clamp(G.aim.y, P.cy - GOAL_HALF, P.cy + GOAL_HALF)); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  if (G.banner && G.bannerT > 0) {
    const big = G.banner === 'GOAL!';
    ctx.fillStyle = big ? 'rgba(8,59,76,0.90)' : 'rgba(8,14,30,0.85)';
    const bw = big ? 560 : 440, bh = big ? 104 : 52;
    rr2(P.cx - bw / 2, 168, bw, bh, 12); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; rr2(P.cx - bw / 2, 168, bw, bh, 12); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center';
    ctx.font = `900 ${big ? 58 : 26}px system-ui, sans-serif`;
    ctx.fillText(G.banner, P.cx, 168 + (big ? 62 : 35));
    if (G.bannerSub) { ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillText(G.bannerSub, P.cx, 168 + 92); }
  }
  if (G.showStats && G.stats) drawStatsPanel(475, 326);
}
function drawStatsPanel(x, y) {
  const s = G.stats, poss = s.poss[0] + s.poss[1] || 1;
  ctx.fillStyle = 'rgba(8,14,30,0.90)'; rr2(x, y, 330, 252, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(142,202,230,0.65)'; ctx.lineWidth = 1.8; rr2(x, y, 330, 252, 12); ctx.stroke();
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
    ['Saves', s.saves[0], s.saves[1]],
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
function drawMenu() {
  ctx.fillStyle = 'rgba(6,10,24,0.62)'; ctx.fillRect(0, 126, W, 502);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT FINAL', P.cx, 236);
  ctx.fillStyle = '#eef3ff'; ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Harborlight (teal, you) vs Embervale (amber) · 6-a-side · two minutes, ninety on the clock', P.cx, 268);
  ctx.font = '600 15.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD move · Shift sprint · hold Space charged shot · X pass · C through-ball · Z tackle · Q switch · mouse aims', P.cx, 300);
  DIFFS.forEach((d, i) => {
    const x = P.cx - 330 + i * 230, y = 336;
    ctx.fillStyle = G.diff === i ? '#0e7c86' : 'rgba(20,30,58,0.92)';
    rr2(x, y, 200, 62, 10); ctx.fill();
    ctx.strokeStyle = G.diff === i ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.2; rr2(x, y, 200, 62, 10); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${d.name}`, x + 100, y + 39);
  });
  ctx.fillStyle = '#ffd166'; rr2(P.cx - 170, 428, 340, 66, 12); ctx.fill();
  ctx.fillStyle = '#1c1c22'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('▶  KICK OFF', P.cx, 471);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Click KICK OFF or press Enter · W toggles rain · throw-ins, corners, free kicks and a trophy at full time', P.cx, 530);
  drawTrophy(P.cx, 596, 0.72);
}
function drawFullTime() {
  ctx.fillStyle = 'rgba(6,10,24,0.45)'; ctx.fillRect(0, 126, W, 502);
  const x = 352, y = 150, w = 576, h = 436;
  ctx.fillStyle = 'rgba(8,14,30,0.93)'; rr2(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; rr2(x, y, w, h, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', P.cx, y + 54);
  drawTrophy(P.cx, y + 128, 1.05);
  const [a, b] = G.score;
  ctx.fillStyle = '#fff'; ctx.font = '900 37px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name} ${a}–${b} ${TEAMS[1].name}`, P.cx, y + 216);
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = '#7fd4dc';
  ctx.fillText(a === b ? 'Honours even — the trophy is shared' : `${TEAMS[a > b ? 0 : 1].name} lift the Floodlight trophy!`, P.cx, y + 248);
  ctx.font = '600 14.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.88)';
  const scorerText = G.scorers.length ? G.scorers.map((s) => `${s.name} ${s.minute}'`).join(' · ') : 'No goals — a defensive masterclass';
  ctx.fillText(scorerText, P.cx, y + 278);
  const s = G.stats, poss = s.poss[0] + s.poss[1] || 1;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`Possession ${Math.round(s.poss[0] / poss * 100)}%–${Math.round(s.poss[1] / poss * 100)}% · Shots ${s.shots[0]}–${s.shots[1]} · On target ${s.onTarget[0]}–${s.onTarget[1]} · Corners ${s.corners[0]}–${s.corners[1]}`, P.cx, y + 308);
  ctx.fillText(`Passes ${s.passes[0]}–${s.passes[1]} · Tackles ${s.tackles[0]}–${s.tackles[1]} · Saves ${s.saves[0]}–${s.saves[1]} · Fouls ${s.fouls[0]}–${s.fouls[1]}`, P.cx, y + 334);
  ctx.fillStyle = '#ffd166'; rr2(P.cx - 150, y + 356, 300, 56, 11); ctx.fill();
  ctx.fillStyle = '#1c1c22'; ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText('↻  REMATCH', P.cx, y + 393);
}
function render() {
  ctx.save();
  if (G.shake > 0) ctx.translate(rr(-G.shake, G.shake) * 0.4, rr(-G.shake, G.shake) * 0.4);
  drawStadium();
  drawPitch();
  const sorted = [...G.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(p);
  drawBall();
  for (const c of G.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); ctx.restore();
  }
  ctx.restore();
  drawHUD();
  if (G.phase === 'menu') drawMenu();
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
    DIFFS.forEach((d, i) => {
      const x = P.cx - 330 + i * 230;
      if (m.x > x && m.x < x + 200 && m.y > 336 && m.y < 398) G.diff = i;
    });
    if (m.x > P.cx - 170 && m.x < P.cx + 170 && m.y > 428 && m.y < 494) startMatch();
    return;
  }
  if (G.phase === 'fulltime') {
    if (m.x > P.cx - 150 && m.x < P.cx + 150 && m.y > 506 && m.y < 562) startMatch();
    return;
  }
  if (G.phase === 'play' && ball.owner === G.controlled) { G.charging = true; G.charge = 0; }
});
window.addEventListener('pointerup', () => {
  if (G.charging && G.phase === 'play' && ball.owner === G.controlled) doShoot(G.controlled, Math.max(0.25, G.charge));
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
    if (k === 'w') G.rain = !G.rain;
    return;
  }
  if (G.phase === 'fulltime' && (k === 'enter' || k === 'r')) { startMatch(); return; }
  if (k === 'p') { if (G.phase === 'paused') G.phase = G.prevPhase; else if (G.phase === 'play') { G.prevPhase = 'play'; G.phase = 'paused'; } return; }
  if (k === 'm') { G.muted = !G.muted; if (crowdGain) crowdGain.gain.value = G.muted ? 0 : 0.05; return; }
  if (k === 't') G.showStats = !G.showStats;
  if (k === 'w' && !keys.has('arrowup')) { /* W is move-up in play; rain toggles from menu */ }
  if (k === 'r' && G.phase !== 'menu') startMatch();
  if (G.phase !== 'play') return;
  if (k === ' ' && ball.owner === G.controlled) { G.charging = true; G.charge = 0; }
  if (k === 'x' && ball.owner === G.controlled) doPass(G.controlled, false);
  if (k === 'c' && ball.owner === G.controlled) doPass(G.controlled, true);
  if (k === 'z') doTackle(G.controlled);
  if (k === 'q' || k === 'tab') switchControlled(false);
});
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k === ' ' ? 'space' : k);
  if (k === ' ' && G.charging) {
    if (G.phase === 'play' && ball.owner === G.controlled) doShoot(G.controlled, Math.max(0.25, G.charge));
    G.charging = false; G.charge = 0;
  }
});
window.addEventListener('blur', () => keys.clear());

// ---------- screenshot staging (?shot=cover|goal|corner|fulltime) ----------
function place(team, idx, x, y, face) {
  const p = teamPlayers(team)[idx];
  p.x = x; p.y = y; p.vx = p.vy = 0; p.moving = 130; p.run = idx * 1.7 + team;
  if (face) p.face = face;
  return p;
}
function stageShot(name) {
  G.frozen = true; G.shotMode = name;
  G.stats = freshStats();
  G.stats.poss = [58, 42]; G.stats.shots = [11, 8]; G.stats.onTarget = [6, 4];
  G.stats.passes = [142, 118]; G.stats.tackles = [9, 11]; G.stats.corners = [5, 3];
  G.stats.fouls = [4, 6]; G.stats.saves = [3, 5];
  G.commentary = [];
  resetPositions(0);
  if (name === 'cover') {
    G.phase = 'play'; G.score = [2, 1];
    G.scorers = [{ team: 0, name: 'L. Marchetti', minute: 23 }, { team: 1, name: 'E. Salazar', minute: 51 }, { team: 0, name: 'S. Adeyemi', minute: 67 }];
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
    say('78 minutes gone and Harborlight lead 2–1 — Marchetti driving at the Embervale box!');
    say('The away end is bouncing. One more goal settles this final.');
    G.tickerX = 60;
  } else if (name === 'goal') {
    G.phase = 'goal'; G.score = [3, 1];
    G.scorers = [{ team: 0, name: 'L. Marchetti', minute: 23 }, { team: 1, name: 'E. Salazar', minute: 51 }, { team: 0, name: 'S. Adeyemi', minute: 67 }, { team: 0, name: 'L. Marchetti', minute: 79 }];
    G.matchT = MATCH_SECONDS * (79.1 / 90);
    place(0, 0, 150, 358, 1); place(0, 1, 360, 250, 1); place(0, 2, 380, 480, 1);
    place(0, 3, 640, 280, 1); place(0, 4, 700, 450, 1);
    const fw = place(0, 5, 1010, 300, 1); fw.celebrate = 2;
    place(1, 0, 1128, 404, -1).dive = 0.4; teamPlayers(1)[0].diveDir = 1;
    place(1, 1, 980, 240, -1); place(1, 2, 1000, 478, -1);
    place(1, 3, 790, 330, -1); place(1, 4, 730, 440, -1); place(1, 5, 500, 360, -1);
    ball.owner = null; ball.x = P.r + 14; ball.y = 322; ball.vx = ball.vy = 0;
    G.controlled = fw; G.lastScorer = fw;
    G.banner = 'GOAL!'; G.bannerSub = "L. Marchetti · HAR 3–1 EMB · 79'"; G.bannerT = 99;
    G.crowdJump = 99;
    rng = mulberry32(777); spawnConfetti(150);
    for (const c of G.confetti) c.y = rr(120, 520);
    say('GOAL! Marchetti bends it beyond Varga — Harborlight 3–1 up with eleven to play!');
    G.tickerX = 40;
  } else if (name === 'corner') {
    G.phase = 'setpiece'; G.score = [1, 1];
    G.scorers = [{ team: 1, name: 'E. Salazar', minute: 34 }, { team: 0, name: 'S. Adeyemi', minute: 58 }];
    G.matchT = MATCH_SECONDS * (63.5 / 90);
    G.showStats = true;
    place(0, 0, 150, 358, 1); place(0, 1, 430, 300, 1); place(0, 2, 460, 430, 1);
    const taker = place(0, 3, 1136, 540, 1);
    place(0, 4, 1020, 300, 1); place(0, 5, 1064, 392, 1);
    place(1, 0, 1150, 358, -1); place(1, 1, 1046, 344, -1); place(1, 2, 1080, 420, -1);
    place(1, 3, 940, 280, -1); place(1, 4, 880, 452, -1); place(1, 5, 620, 358, -1);
    ball.owner = taker; ball.x = P.r - 16; ball.y = P.b - 16; ball.lastTouch = 0;
    G.controlled = taker; G.aim = { x: 1058, y: 356 };
    G.passTarget = teamPlayers(0)[5];
    G.banner = 'Corner kick · Harborlight'; G.bannerSub = ''; G.bannerT = 99;
    say('Corner to Harborlight. Nakamura over it, Marchetti lurking at the far post…');
    G.tickerX = 50;
  } else if (name === 'fulltime') {
    G.phase = 'fulltime'; G.score = [3, 1];
    G.scorers = [{ team: 0, name: 'L. Marchetti', minute: 23 }, { team: 1, name: 'E. Salazar', minute: 51 }, { team: 0, name: 'S. Adeyemi', minute: 67 }, { team: 0, name: 'L. Marchetti', minute: 79 }];
    G.matchT = MATCH_SECONDS;
    place(0, 0, 170, 330, 1); place(0, 1, 300, 470, 1); place(0, 2, 240, 250, 1);
    place(0, 3, 430, 520, 1); place(0, 4, 980, 500, 1);
    const fw = place(0, 5, 1050, 250, 1); fw.celebrate = 2;
    place(1, 0, 1130, 380, -1); place(1, 1, 1020, 470, -1); place(1, 2, 960, 230, -1);
    place(1, 3, 260, 520, -1); place(1, 4, 330, 200, -1); place(1, 5, 180, 440, -1);
    ball.owner = null; ball.x = P.cx; ball.y = P.cy + 120; ball.vx = ball.vy = 0;
    G.controlled = fw; G.crowdJump = 99;
    rng = mulberry32(999); spawnConfetti(170);
    for (const c of G.confetti) c.y = rr(110, 560);
    say('Full time! Harborlight lift the Floodlight trophy, 3–1.');
    G.tickerX = 30;
  }
  render();
  window.__shotReady = true;
}

// ---------- boot + loop ----------
G.stats = freshStats();
resetPositions(0);
G.phase = 'menu';
say('Welcome to the Floodlight Final — Harborlight in teal, Embervale in amber.');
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
  },
};
