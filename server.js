const express = require('express'), http = require('http'), path = require('path'), crypto = require('crypto');
const { Server } = require('socket.io');
const S = require('./board');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_, r) => r.send('ok'));
const srv = http.createServer(app), io = new Server(srv);

const rooms = {};
const id = () => crypto.randomBytes(12).toString('hex');
const d6 = () => crypto.randomInt(1, 7);
const clean = s => String(s || '').replace(/[<>]/g, '').trim().slice(0, 16);
const HP = new Set(['brown', 'lb', 'pk', 'or', 'rd', 'yl', 'gn', 'db']);
const SZ = {}; S.forEach(s => SZ[s[1]] = (SZ[s[1]] || 0) + 1);
const COL = ['#F15BB5', '#4DEEEA', '#FFC857', '#A66BFF', '#43D99A', '#FF647C', '#48A8FF', '#FF9F43'];
const CH = [['Bank pays you a dividend of $50', 50], ['Pay poor tax of $15', -15], ['Advance to GO', 'go'], ['Go to Jail', 'jail'], ['Advance to Boardwalk', 39], ['Go back 3 spaces', 'b3']];
const CC = [['Bank error in your favor. Collect $200', 200], ['Doctor’s fee. Pay $50', -50], ['Advance to GO', 'go'], ['Go to Jail', 'jail'], ['Holiday fund matures. Receive $100', 100], ['Pay hospital fees of $100', -100]];

const cur = r => r.pl[r.turn];
const log = (r, t) => { r.log.push(t); if (r.log.length > 40) r.log.shift(); };
const newCode = () => { let c; do c = crypto.randomBytes(3).toString('hex').toUpperCase(); while (rooms[c]); return c; };
const owned = (r, t, o) => Object.keys(r.owner).filter(i => S[i][1] === t && r.owner[i] === o).length;

function pub(r) {
  return {
    code: r.code, started: r.started, host: r.host, turn: r.started ? cur(r).id : null, phase: r.phase,
    dice: r.dice, owner: r.owner, winner: r.winner, log: r.log, chat: r.chat,
    pl: r.pl.map(p => ({ id: p.id, name: p.name, c: p.c, pos: p.pos, money: p.money, jail: p.jail, out: p.out, on: p.on,
      n: Object.values(r.owner).filter(o => o === p.id).length }))
  };
}
const push = r => { r.t = Date.now(); io.to(r.code).emit('state', pub(r)); };

function move(r, p, n) { if (p.pos + n >= 40) { p.money += 200; log(r, `${p.name} passed GO (+$200)`); } p.pos = (p.pos + n) % 40; }
function jail(r, p) { p.pos = 10; p.jail = 1; r.again = false; log(r, `${p.name} goes to Jail`); }

function pay(r, p, amt, to) {
  if (p.money >= amt) { p.money -= amt; if (to) to.money += amt; return true; }
  log(r, `${p.name} cannot pay $${amt} and is bankrupt`);
  if (to) to.money += p.money;
  p.money = 0; p.out = true;
  for (const i in r.owner) if (r.owner[i] === p.id) { if (to) r.owner[i] = to.id; else delete r.owner[i]; }
  const alive = r.pl.filter(x => !x.out);
  if (alive.length === 1) { r.winner = alive[0].id; r.phase = 'over'; log(r, `${alive[0].name} wins the game!`); }
  return false;
}

function land(r, p) {
  const s = S[p.pos], t = s[1]; r.pending = null;
  if (HP.has(t) || t === 'rr' || t === 'ut') {
    const o = r.owner[p.pos];
    if (o === undefined) { r.pending = p.pos; log(r, `${p.name} landed on ${s[0]} ($${s[2]})`); }
    else if (o !== p.id) {
      const ow = r.pl.find(x => x.id === o); let rent;
      if (t === 'rr') rent = 25 * 2 ** (owned(r, 'rr', o) - 1);
      else if (t === 'ut') rent = (r.dice[0] + r.dice[1]) * (owned(r, 'ut', o) === 2 ? 10 : 4);
      else { rent = +s[3]; if (owned(r, t, o) === SZ[t]) rent *= 2; }
      log(r, `${p.name} pays $${rent} rent to ${ow.name} for ${s[0]}`);
      pay(r, p, rent, ow);
    }
  } else if (t === 'tax') { log(r, `${p.name} pays $${s[2]} ${s[0]}`); pay(r, p, +s[2], null); }
  else if (t === 'gj') jail(r, p);
  else if (t === 'cc' || t === 'ch') {
    const deck = t === 'cc' ? CC : CH, [txt, e] = deck[crypto.randomInt(deck.length)];
    log(r, `${p.name} draws: ${txt}`);
    if (e === 39) { p.pos = 39; land(r, p); }
    else if (typeof e === 'number' && e > 0) p.money += e;
    else if (typeof e === 'number') pay(r, p, -e, null);
    else if (e === 'go') { p.pos = 0; p.money += 200; }
    else if (e === 'jail') jail(r, p);
    else if (e === 'b3') { p.pos = (p.pos + 37) % 40; land(r, p); }
  }
}

function next(r) {
  r.dbl = 0; r.again = false; r.pending = null;
  do r.turn = (r.turn + 1) % r.pl.length; while (cur(r).out);
  r.phase = 'roll'; log(r, `${cur(r).name}’s turn`);
}
function fin(r) {
  if (r.phase === 'over') return;
  const p = cur(r);
  if (p.out) return next(r);
  r.phase = r.pending != null ? 'buy' : (r.again ? 'roll' : 'end');
}

const A = {
  roll(r, p) {
    if (r.phase !== 'roll') return;
    const a = d6(), b = d6(), dbl = a === b; r.dice = [a, b]; r.again = false;
    if (p.jail) {
      if (dbl) { p.jail = 0; log(r, `${p.name} rolled doubles and leaves Jail`); }
      else if (p.jail >= 3) { log(r, `${p.name} pays $50 to leave Jail`); p.jail = 0; if (!pay(r, p, 50, null)) return fin(r); }
      else { p.jail++; log(r, `${p.name} rolled ${a}+${b} and stays in Jail`); r.phase = 'end'; return; }
      move(r, p, a + b); land(r, p); return fin(r);
    }
    r.dbl = dbl ? r.dbl + 1 : 0;
    if (r.dbl === 3) { log(r, `${p.name} rolled three doubles`); jail(r, p); r.phase = 'end'; return; }
    log(r, `${p.name} rolled ${a}+${b}`);
    move(r, p, a + b); land(r, p);
    r.again = dbl && !p.jail && !p.out; fin(r);
  },
  buy(r, p) {
    if (r.phase !== 'buy') return;
    const i = r.pending, pr = +S[i][2]; if (p.money < pr) return;
    p.money -= pr; r.owner[i] = p.id; log(r, `${p.name} buys ${S[i][0]} for $${pr}`);
    r.pending = null; r.phase = r.again ? 'roll' : 'end';
  },
  pass(r, p) {
    if (r.phase !== 'buy') return;
    log(r, `${p.name} passes on ${S[r.pending][0]}`); r.pending = null; r.phase = r.again ? 'roll' : 'end';
  },
  jailpay(r, p) {
    if (r.phase !== 'roll' || !p.jail || p.money < 50) return;
    p.money -= 50; p.jail = 0; log(r, `${p.name} pays $50 to leave Jail`);
  },
  end(r) { if (r.phase === 'end') next(r); }
};

io.on('connection', sock => {
  const reply = (cb, o) => typeof cb === 'function' && cb(o);
  const mk = (r, name) => {
    const p = { id: id(), secret: id(), name: clean(name) || 'Player', c: COL[r.pl.length], pos: 0, money: 1500, jail: 0, out: false, on: false, lc: 0 };
    r.pl.push(p); return p;
  };
  const enter = (r, p) => { sock.join(r.code); sock.data = { code: r.code, pid: p.id }; p.on = true; push(r); };
  const ctx = () => { const r = rooms[sock.data && sock.data.code]; return r ? [r, r.pl.find(p => p.id === sock.data.pid)] : []; };

  sock.on('create', ({ name } = {}, cb) => {
    const r = { code: newCode(), started: false, pl: [], owner: {}, log: [], chat: [], turn: 0, phase: 'lobby', dice: [0, 0], dbl: 0, again: false, pending: null, winner: null };
    rooms[r.code] = r; const p = mk(r, name); r.host = p.id; enter(r, p);
    reply(cb, { ok: 1, code: r.code, pid: p.id, secret: p.secret });
  });
  sock.on('join', ({ code, name } = {}, cb) => {
    const r = rooms[String(code || '').toUpperCase()];
    if (!r) return reply(cb, { err: 'Room not found' });
    if (r.started) return reply(cb, { err: 'Game already started' });
    if (r.pl.length >= 8) return reply(cb, { err: 'Room is full' });
    const p = mk(r, name); enter(r, p);
    reply(cb, { ok: 1, code: r.code, pid: p.id, secret: p.secret });
  });
  sock.on('resume', ({ code, pid, secret } = {}, cb) => {
    const r = rooms[code], p = r && r.pl.find(x => x.id === pid && x.secret === secret);
    if (!p) return reply(cb, { err: 'Session expired' });
    enter(r, p); reply(cb, { ok: 1 });
  });
  sock.on('start', () => {
    const [r, p] = ctx();
    if (!r || r.started || !p || r.host !== p.id || r.pl.length < 2) return;
    r.started = true; r.turn = 0; r.phase = 'roll'; log(r, `Game started — ${cur(r).name} goes first`); push(r);
  });
  sock.on('act', ({ type } = {}) => {
    const [r, p] = ctx();
    if (!r || !r.started || r.phase === 'over' || cur(r).id !== p.id || !Object.hasOwn(A, type)) return;
    A[type](r, p); push(r);
  });
  sock.on('chat', ({ text } = {}) => {
    const [r, p] = ctx(); const t = String(text || '').replace(/[<>]/g, '').trim().slice(0, 200);
    if (!r || !p || !t || Date.now() - p.lc < 1000) return;
    p.lc = Date.now(); r.chat.push({ n: p.name, c: p.c, t }); if (r.chat.length > 40) r.chat.shift(); push(r);
  });
  sock.on('disconnect', () => { const [r, p] = ctx(); if (p) { p.on = false; push(r); } });
});

setInterval(() => { for (const c in rooms) if (!rooms[c].pl.some(p => p.on) && Date.now() - rooms[c].t > 6 * 3600e3) delete rooms[c]; }, 600e3);
srv.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('Neon Monopoly on', process.env.PORT || 3000));
