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
// Controls: WASD/arrows move · Shift sprint (stamina) · hold Space charged
// shot (mouse aims) · X pass · C through-ball · Z tackle/pressure ·
// Q/Tab switch player · mouse marker aims passes and shots · T stats ·
// menu: 1/2/3 difficulty, W weather (clear/rain/snow), L match length ·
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
};
const ball = { x: P.cx, y: P.cy, vx: 0, vy: 0, owner: null, lastTouch: 0, spin: 0, receiver: null, shotBy: null, looseT: 0 };

function freshStats() {
  return { poss: [0, 0], shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0], fouls: [0, 0], corners: [0, 0], saves: [0, 0], xg: [0, 0] };
}
function anchor(team, i) {
  const [u, v] = FORM[i];
  const x = team === 0 ? P.x + u * P.w : P.r - u * P.w;
  return { x, y: P.cy + v * (P.h / 2 - 34) };
}
function applyStage() { TEAMS[1] = OPPONENTS[G.stage]; }
function makePlayers() {
  const prev = G.players; // keep per-player event stats across kickoff resets (ratings)
  G.players = [];
  for (let team = 0; team < 2; team++) {
    const roster = team === 0 ? ROSTER : OPPONENTS[G.stage].roster;
    roster.forEach(([num, role, name], i) => {
      const a = anchor(team, i);
      G.players.push({
        team, idx: i, num, role, name, x: a.x, y: a.y, vx: 0, vy: 0,
        face: team === 0 ? 1 : -1, run: rr(0, 6), stamina: 1,
        skin: SKINS[(i + team * 3) % SKINS.length], hair: HAIRS[(i * 2 + team) % HAIRS.length],
        think: rr(0, 0.4), tx: a.x, ty: a.y, dive: 0, diveDir: 0, lunge: 0, cool: 0, celebrate: 0,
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
  applyStage();
  MATCH_SECONDS = G.matchLen;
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
  spawnConfetti(won ? 190 : 60);
  const [a, b] = G.score;
  say(G.shootout ? `Harborlight ${won ? 'win' : 'lose'} the shootout ${G.shootout.score[0]}–${G.shootout.score[1]} after a ${a}–${b} draw!` :
    won ? (G.stage === 2 ? `Full time! Harborlight lift the Floodlight trophy, ${a}–${b}!` : `Full time! Harborlight advance, ${a}–${b}.`) :
    `Full time. ${TEAMS[1].name} win ${b}–${a} — Harborlight must retry the tie.`);
  announce(`Full time. Harborlight ${a}, ${TEAMS[1].name} ${b}.`);
}
function advanceCup() { // full-time button / Enter
  if (matchWinner() === 0 && G.stage < 2) { G.stage++; startMatch(); }
  else if (matchWinner() === 0) { G.stage = 0; G.cupResults = []; startMatch(); } // champions: new cup run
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
function goalScored(team, scorer) {
  G.score[team]++;
  const minute = Math.max(1, Math.round((G.matchT / MATCH_SECONDS) * 90));
  G.scorers.push({ team, name: scorer ? scorer.name : 'Unknown', minute });
  G.lastScorer = scorer;
  if (scorer) {
    scorer.ev.goals++;
    if (G.lastPasser && G.lastPasser.team === team && G.lastPasser !== scorer && G.matchT - G.lastPassT < 8) G.lastPasser.ev.assists++;
  }
  G.mom += team === 0 ? 1.6 : -1.6;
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
  G.stats.passes[p.team]++; p.ev.passes++;
  G.lastPasser = p; G.lastPassT = G.matchT;
  kickBall(p, tx, ty, clamp(d * 2.1, 300, 640), through ? 'through' : 'pass');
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
    G.stats.tackles[p.team]++; p.ev.tackles++;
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
      if (Math.abs(ball.y - gk.y) < 74 * reach + 16 && rng() < 0.82) {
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
      if (p.role === 'GK') continue;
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
  if (G.frozen) return;
  if (G.phase === 'shootout') updateShootout(dt);
  if (G.phase === 'play') {
    G.mom *= Math.exp(-dt * 0.14);
    G.momT += dt;
    if (G.momT > 1.1) { G.momT = 0; G.momentum.push(clamp(G.mom, -2.4, 2.4)); if (G.momentum.length > 110) G.momentum.shift(); }
    if (!ball.owner) { G.trail.push({ x: ball.x, y: ball.y }); if (G.trail.length > 110) G.trail.shift(); }
    else if (G.trail.length > 26) G.trail.splice(0, G.trail.length - 26);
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
for (let row = 0; row < 6; row++) for (let i = 0; i < 205; i++) {
  CROWD.push({ x: 10 + i * 6.25 + crowdRng() * 3, y: 15 + row * 12.4 + crowdRng() * 3.6, c: ['#ffd166', '#0e7c86', '#f2a007', '#e8e8f0', '#ef476f', '#8ecae6', '#cdb4db'][Math.floor(crowdRng() * 7)], ph: crowdRng() * 6.28 });
}
const GRASS_NOISE = [];
for (let i = 0; i < 900; i++) GRASS_NOISE.push({ x: P.x + crowdRng() * P.w, y: P.y + crowdRng() * P.h, a: crowdRng() * 0.16 });
function rr2(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function drawStadium() {
  const sky = ctx.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, '#0a1230'); sky.addColorStop(1, '#1b2a52');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 132);
  // three seating tiers with gangways, under a roof truss with flags
  const tiers = ['#1d2745', '#232c47', '#2a3556'];
  tiers.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, 8 + i * 27, W, 27); });
  ctx.fillStyle = 'rgba(8,12,26,0.85)';
  for (let i = 0; i < 9; i++) ctx.fillRect(70 + i * 142, 8, 13, 82); // gangway stairs
  for (const c of CROWD) {
    const jump = G.crowdJump > 0 ? Math.abs(Math.sin(G.t * 9 + c.ph)) * 5 : Math.sin(G.t * 1.6 + c.ph) * 0.8;
    ctx.fillStyle = c.c;
    ctx.beginPath(); ctx.arc(c.x, c.y - jump, 2.6, 0, 6.29); ctx.fill();
    ctx.fillRect(c.x - 2.4, c.y - jump + 2.4, 4.8, 4.6);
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
  ctx.fillText(`${TEAMS[0].short} ${G.score[0]}–${G.score[1]} ${TEAMS[1].short}   ${G.phase === 'shootout' ? 'PENS' : clockText()}`, P.cx, 68);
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
  drawBoards(96); drawBoards(592);
  ctx.fillStyle = '#0d1526'; ctx.fillRect(0, 628, W, H - 628);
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
  } else if (G.weather === 2) { // falling snow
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
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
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
  for (const pl of G.players) {
    ctx.fillStyle = TEAMS[pl.team].kit;
    ctx.beginPath(); ctx.arc(mx(pl.x), my(pl.y), pl === G.controlled ? 4.4 : 3.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = pl === G.controlled ? '#ffd166' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx(ball.x), my(ball.y), 2.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = 'bold 9.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('TACTICAL MAP · 2-2-1', x + 8, y + 12);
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
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`#${cp.num} ${cp.name} · ${cp.role} · ${rating(cp).toFixed(1)}`, 22, 650);
    ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('STAMINA', 22, 670);
    ctx.fillStyle = '#26314f'; rr2(86, 661, 150, 10, 5); ctx.fill();
    ctx.fillStyle = cp.stamina > 0.3 ? '#7bd88a' : '#ef476f'; rr2(86, 661, 150 * cp.stamina, 10, 5); ctx.fill();
    if (G.charging) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText('SHOT POWER', 22, 692);
      ctx.fillStyle = '#26314f'; rr2(106, 683, 130, 10, 5); ctx.fill();
      ctx.fillStyle = G.charge > 0.9 ? '#ef476f' : '#ffd166'; rr2(106, 683, 130 * G.charge, 10, 5); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText('WASD move · Shift sprint · Space shoot', 22, 692);
      ctx.fillText('X pass · C through · Z tackle · Q switch', 22, 708);
    }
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
  ctx.fillText('COMMENTARY', 862, 655);
  ctx.font = '600 12px system-ui, sans-serif';
  G.commentary.slice(-3).forEach((line, i) => {
    ctx.fillStyle = i === 2 ? '#eef3ff' : 'rgba(238,243,255,0.55)';
    let text = line;
    while (ctx.measureText(text).width > 442 && text.length > 8) text = text.slice(0, -2);
    if (text !== line) text += '…';
    ctx.fillText(text, 808, 676 + i * 16);
  });
  // aim marker + pass/shot guide
  if ((G.phase === 'play' && ball.owner === G.controlled) || G.phase === 'shootout') {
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
  }
  if (G.phase === 'goal') drawReplay();
  if (G.phase === 'shootout') drawShootout();
  if (G.showStats && G.stats) drawStatsPanel(475, 300);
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
function drawMenu() {
  ctx.fillStyle = 'rgba(6,10,24,0.62)'; ctx.fillRect(0, 126, W, 502);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT FINAL', P.cx, 202);
  ctx.fillStyle = '#eef3ff'; ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(`The Floodlight Cup: three ties, one trophy. Tonight — ${STAGES[G.stage].toLowerCase()}, Harborlight v ${TEAMS[1].name}. Level means penalties.`, P.cx, 232);
  drawBracket(238, 250, 804, 86, false);
  DIFFS.forEach((d, i) => {
    const x = P.cx - 330 + i * 230, y = 352;
    ctx.fillStyle = G.diff === i ? '#0e7c86' : 'rgba(20,30,58,0.92)';
    rr2(x, y, 200, 56, 10); ctx.fill();
    ctx.strokeStyle = G.diff === i ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.2; rr2(x, y, 200, 56, 10); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${d.name}`, x + 100, y + 36);
  });
  // weather + match-length selectors
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('WEATHER (W)', 400, 436); ctx.fillText('MATCH LENGTH (L)', 880, 436);
  WEATHERS.forEach((wname, i) => {
    const x = 238 + i * 112, y = 446;
    ctx.fillStyle = G.weather === i ? '#0e7c86' : 'rgba(20,30,58,0.92)'; rr2(x, y, 104, 38, 8); ctx.fill();
    ctx.strokeStyle = G.weather === i ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.8; rr2(x, y, 104, 38, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(wname.replace(' night', ''), x + 52, y + 25);
  });
  [60, 120, 240].forEach((secs, i) => {
    const x = 718 + i * 112, y = 446;
    ctx.fillStyle = G.matchLen === secs ? '#0e7c86' : 'rgba(20,30,58,0.92)'; rr2(x, y, 104, 38, 8); ctx.fill();
    ctx.strokeStyle = G.matchLen === secs ? '#ffd166' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.8; rr2(x, y, 104, 38, 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${secs / 60} min`, x + 52, y + 25);
  });
  ctx.fillStyle = '#ffd166'; rr2(P.cx - 170, 502, 340, 62, 12); ctx.fill();
  ctx.fillStyle = '#1c1c22'; ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(`▶  KICK OFF · ${STAGES[G.stage]}`, P.cx, 543);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('WASD move · Shift sprint · hold Space charged shot · X pass · C through-ball · Z tackle · Q switch · mouse aims · T stats', P.cx, 596);
}
function drawFullTime() {
  ctx.fillStyle = 'rgba(6,10,24,0.45)'; ctx.fillRect(0, 126, W, 502);
  const x = 238, y = 140, w = 804, h = 452;
  ctx.fillStyle = 'rgba(8,14,30,0.94)'; rr2(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; rr2(x, y, w, h, 16); ctx.stroke();
  const [a, b] = G.score, winner = matchWinner(), won = winner === 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(won && G.stage === 2 ? '🏆 CHAMPIONS!' : 'FULL TIME', P.cx, y + 52);
  // left: trophy, score, scorers, stats, button
  const lx = x + 222;
  drawTrophy(lx, y + 128, 0.92);
  ctx.fillStyle = '#fff'; ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name} ${a}–${b} ${TEAMS[1].name}`, lx, y + 208);
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = won ? '#7bd88a' : '#ef476f';
  ctx.fillText(G.shootout ? `Harborlight ${won ? 'win' : 'lose'} ${G.shootout.score[0]}–${G.shootout.score[1]} on penalties`
    : won ? (G.stage === 2 ? 'Harborlight lift the Floodlight trophy!' : `Harborlight advance to the ${STAGES[G.stage + 1].toLowerCase()}!`)
    : `${TEAMS[1].name} win — retry the tie`, lx, y + 238);
  ctx.font = '600 13.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText(G.scorers.length ? G.scorers.map((sc) => `${sc.name} ${sc.minute}'`).join(' · ') : 'No goals in ninety minutes', lx, y + 266);
  const s = G.stats, poss = s.poss[0] + s.poss[1] || 1;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`Possession ${Math.round(s.poss[0] / poss * 100)}%–${Math.round(s.poss[1] / poss * 100)}% · Shots ${s.shots[0]}–${s.shots[1]} · xG ${s.xg[0].toFixed(2)}–${s.xg[1].toFixed(2)}`, lx, y + 296);
  ctx.fillText(`Corners ${s.corners[0]}–${s.corners[1]} · Passes ${s.passes[0]}–${s.passes[1]} · Saves ${s.saves[0]}–${s.saves[1]} · Fouls ${s.fouls[0]}–${s.fouls[1]}`, lx, y + 322);
  ctx.fillStyle = '#ffd166'; rr2(lx - 160, y + 352, 320, 58, 11); ctx.fill();
  ctx.fillStyle = '#1c1c22'; ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(won && G.stage < 2 ? `▶  ${STAGES[G.stage + 1]}` : won ? '↻  NEW CUP RUN' : '↻  RETRY THE TIE', lx, y + 390);
  // right: player ratings + man of the match
  const rx = x + 478, rw = w - 478 - 30;
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('HARBORLIGHT RATINGS', rx, y + 92);
  const squad = teamPlayers(0).map((pl) => ({ pl, r: rating(pl) })).sort((m, n) => n.r - m.r);
  squad.forEach(({ pl, r }, i) => {
    const ry = y + 118 + i * 33;
    ctx.fillStyle = i === 0 ? '#ffd166' : '#fff'; ctx.font = 'bold 13.5px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${i === 0 ? '★ ' : ''}#${pl.num} ${pl.name} ${pl.role}`, rx, ry);
    ctx.fillStyle = '#26314f'; rr2(rx, ry + 6, rw - 52, 8, 4); ctx.fill();
    ctx.fillStyle = r >= 8 ? '#2fbf71' : r >= 7 ? '#7bd88a' : r >= 6.4 ? '#ffd166' : '#ef476f';
    rr2(rx, ry + 6, (rw - 52) * (r / 10), 8, 4); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(r.toFixed(1), rx + rw, ry + 4);
  });
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`★ Man of the match: ${squad[0].pl.name} (${squad[0].r.toFixed(1)})`, rx, y + 338);
  drawBracket(rx, y + 356, rw, 62, true);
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
      if (m.x > x && m.x < x + 200 && m.y > 352 && m.y < 408) G.diff = i;
    });
    WEATHERS.forEach((wname, i) => {
      const x = 238 + i * 112;
      if (m.x > x && m.x < x + 104 && m.y > 446 && m.y < 484) G.weather = i;
    });
    [60, 120, 240].forEach((secs, i) => {
      const x = 718 + i * 112;
      if (m.x > x && m.x < x + 104 && m.y > 446 && m.y < 484) G.matchLen = secs;
    });
    if (m.x > P.cx - 170 && m.x < P.cx + 170 && m.y > 502 && m.y < 564) startMatch();
    return;
  }
  if (G.phase === 'fulltime') {
    if (m.x > 300 && m.x < 620 && m.y > 492 && m.y < 550) advanceCup();
    return;
  }
  if (G.phase === 'shootout') { takeKick(); return; }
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
    if (k === 'w') G.weather = (G.weather + 1) % 3;
    if (k === 'l') G.matchLen = G.matchLen === 60 ? 120 : G.matchLen === 120 ? 240 : 60;
    return;
  }
  if (G.phase === 'fulltime' && (k === 'enter' || k === 'r')) { advanceCup(); return; }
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
  const scorers3 = [{ team: 0, name: 'L. Marchetti', minute: 23 }, { team: 1, name: 'E. Salazar', minute: 51 }, { team: 0, name: 'S. Adeyemi', minute: 67 }];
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
    say('Adeyemi put Harborlight ahead on 67 — the momentum graph is all teal now.');
    say('78 minutes gone, Harborlight lead the final 2–1.');
    say('Marchetti driving at the Embervale box — one more settles it!');
    G.tickerX = 60;
  } else if (name === 'goal') {
    G.phase = 'goal'; G.score = [3, 1];
    G.scorers = [...scorers3, { team: 0, name: 'L. Marchetti', minute: 79 }];
    G.matchT = MATCH_SECONDS * (79.1 / 90);
    place(0, 0, 150, 358, 1); place(0, 1, 360, 250, 1); place(0, 2, 380, 480, 1);
    place(0, 3, 640, 280, 1); place(0, 4, 700, 450, 1);
    const fw = place(0, 5, 1010, 300, 1); fw.celebrate = 2;
    place(1, 0, 1128, 404, -1).dive = 0.4; teamPlayers(1)[0].diveDir = 1;
    place(1, 1, 980, 240, -1); place(1, 2, 1000, 478, -1);
    place(1, 3, 790, 330, -1); place(1, 4, 730, 440, -1); place(1, 5, 500, 360, -1);
    ball.owner = null; ball.x = P.r + 14; ball.y = 322; ball.vx = ball.vy = 0;
    G.trail = Array.from({ length: 26 }, (_, i) => {
      const k = i / 25;
      return { x: 902 + k * 288, y: 352 - Math.sin(k * 2.4) * 34 - k * 12 };
    });
    G.controlled = fw; G.lastScorer = fw;
    G.banner = 'GOAL!'; G.bannerSub = "L. Marchetti · HAR 3–1 EMB · 79'"; G.bannerT = 99;
    G.crowdJump = 99;
    rng = mulberry32(777); spawnConfetti(150);
    for (const c of G.confetti) c.y = rr(120, 520);
    say('Marchetti bends it beyond Varga — Harborlight 3–1 up!');
    say('His second of the final. The replay shows the curl on that finish.');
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
    say('Three rounds each: 2–2. Marchetti places the ball for the fourth.');
    say('Varga bounces on his line. Pick a corner, Harborlight…');
    G.crowdJump = 99;
  } else if (name === 'fulltime') {
    G.phase = 'fulltime'; G.score = [3, 1];
    G.scorers = [...scorers3, { team: 0, name: 'L. Marchetti', minute: 79 }];
    G.matchT = MATCH_SECONDS;
    G.cupResults[2] = { opp: 'EMB', score: [3, 1], pens: null, won: true };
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
    say('Marchetti, two goals in the final — man of the match, surely.');
    say('Quarter-final, semi-final, final: a perfect cup run under the lights.');
  }
  render();
  window.__shotReady = true;
}

// ---------- boot + loop ----------
applyStage();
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
    startShootout, advanceCup, rating,
  },
};
