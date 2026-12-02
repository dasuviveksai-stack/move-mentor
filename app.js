{
/* ============================================================
   Move Mentor: Stockfish analysis, move grading, coaching
   and an opening trainer. Runs fully in the browser.
   ============================================================ */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strip = s => String(s).replace(/[+#?!]/g, '');
const NAME = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' };
const VAL = { p:1, n:3, b:3, r:5, q:9, k:0 };
const CLS = {
  book:{label:'Book', sym:'B'}, brilliant:{label:'Brilliant', sym:'!!'}, best:{label:'Best move', sym:'✓'}, excellent:{label:'Strong', sym:'+'},
  good:{label:'Good', sym:'='}, inaccuracy:{label:'Inaccuracy', sym:'?!'}, mistake:{label:'Mistake', sym:'?'},
  blunder:{label:'Blunder', sym:'??'}, miss:{label:'Missed win', sym:'×'}
};
const ORDER = ['book','brilliant','best','excellent','good','inaccuracy','mistake','miss','blunder'];
const BAD = new Set(['inaccuracy','mistake','blunder','miss']);
const store = { get(k){ try { return localStorage.getItem(k); } catch { return null; } },
                set(k,v){ try { localStorage.setItem(k,v); } catch {} } };

/* ---------------- Engine (Stockfish in a Web Worker) ---------------- */
class Engine {
  constructor(path) {
    this.listeners = [];
    this.chain = Promise.resolve();
    this.w = new Worker(path);
    this.w.onmessage = e => { const l = String(e.data); this.listeners.slice().forEach(f => f(l)); };
    this.ready = new Promise((res, rej) => {
      this.w.onerror = () => rej(new Error('engine failed to load'));
      setTimeout(() => rej(new Error('engine took too long to start')), 25000);
      const p = this.waitFor(l => l === 'uciok');
      this.send('uci');
      p.then(() => { this.send('setoption name Hash value 32');
        const r = this.waitFor(l => l === 'readyok'); this.send('isready'); return r; }).then(res);
    });
  }
  send(c) { this.w.postMessage(c); }
  waitFor(pred) {
    return new Promise(res => { const f = l => { if (pred(l)) { this.listeners = this.listeners.filter(x => x !== f); res(l); } }; this.listeners.push(f); });
  }
  analyse(fen, depth) {
    const job = async () => {
      await this.ready;
      let last = null;
      const f = l => { if (l.startsWith('info') && l.includes(' score ') && l.includes(' pv ') && !l.includes('bound')) last = l; };
      this.listeners.push(f);
      const done = this.waitFor(l => l.startsWith('bestmove'));
      this.send('position fen ' + fen);
      this.send('go depth ' + depth);
      const bm = await done;
      this.listeners = this.listeners.filter(x => x !== f);
      const sc = last && last.match(/score (cp|mate) (-?\d+)/);
      const pv = last && last.match(/ pv (.+)$/);
      return { type: sc ? sc[1] : 'cp', val: sc ? +sc[2] : 0, pv: pv ? pv[1].trim().split(/\s+/) : [], best: bm.split(' ')[1] };
    };
    const p = this.chain.then(job);
    this.chain = p.catch(() => {});
    return p;
  }
}
// Stockfish 18 (WASM, NNUE) is used when the browser supports it; Stockfish 10 (asm.js) is the fallback.
let enginePromise = null, engineName = '';
function getEngine() {
  if (!enginePromise) enginePromise = (async () => {
    let e;
    try { e = new Engine('vendor/stockfish-18-lite-single.js'); await e.ready; engineName = 'Stockfish 18'; return e; }
    catch { try { e && e.w.terminate(); } catch {} }
    e = new Engine('vendor/stockfish.js'); await e.ready; engineName = 'Stockfish 10 (fallback)'; return e;
  })().catch(err => { enginePromise = null; throw err; });
  return enginePromise;
}

/* --------------- Evaluation helpers --------------- */
// Store every evaluation from White's point of view.
async function evaluate(fen, depth) {
  const c = new Chess(fen);
  const turn = c.turn();
  if (c.in_checkmate()) return { cp: turn === 'w' ? -100000 : 100000, mateFor: turn === 'w' ? 'b' : 'w', mateIn: 0, best: null, pv: [] };
  if (c.in_stalemate() || c.insufficient_material()) return { cp: 0, mateFor: null, mateIn: null, best: null, pv: [] };
  const r = await (await getEngine()).analyse(fen, depth);
  const sgn = turn === 'w' ? 1 : -1;
  if (r.type === 'mate') {
    const wm = r.val * sgn;
    return { cp: Math.sign(wm || -sgn) * (100000 - Math.abs(wm) * 100), mateFor: wm > 0 ? 'w' : 'b', mateIn: Math.abs(r.val), best: r.best, pv: r.pv };
  }
  return { cp: r.val * sgn, mateFor: null, mateIn: null, best: r.best, pv: r.pv };
}
const winPct = cp => { const x = Math.max(-1500, Math.min(1500, cp)); return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * x)) - 1); };
// "Played like" rating.
// 1. Convert the chess.com rating to its Lichess equivalent, using the ChessGoals comparison table
//    (chessgoals.com/rating-comparison, July 2026).
// 2. Typical accuracy at that level, fitted on 11,400 player-games from the Lichess open database
//    (CC0, October 2026), with accuracy computed by this app's own method from Lichess's engine evals.
// 3. Add 20 Lichess points per accuracy point above or below typical (up to +/-800), then convert back.
// Single-game accuracy is noisy (spread about 13 points), so 20 is about a fifth of the full
// 107-point slope between rating levels. That keeps one easy game from producing a huge number.
const CG_CC = [500,600,700,800,900,1000,1100,1200,1300,1400,1500,1600,1700,1800,1900,2000,2100,2200,2300,2400,2500,2600,2700,2800,2900,3000];
const CG_LI_BLITZ = [1090,1160,1225,1290,1360,1425,1490,1555,1620,1685,1755,1820,1885,1950,2015,2080,2145,2210,2275,2340,2410,2475,2540,2610,2675,2745];
const CG_LI_RAPID = [1290,1360,1425,1490,1555,1615,1680,1740,1795,1850,1905,1960,2015,2065,2115,2165,2215,2260,2310,2355,2400,2445,2490,2530,2575,2615];
const CG_CC_BLITZ = [500,800,1000,1200,1500,1800,2000,2200], CG_CC_RAPID = [815,1085,1255,1420,1655,1870,1995,2110];
const TYPICAL = { blitz: [61.55, 8.64], rapid: [58.66, 11.27] };
function interp(x, xs, ys) {
  let i = 1; while (i < xs.length - 1 && x > xs[i]) i++;
  return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
}
function ratingKind(H) {
  const tc = H.TimeControl || '', base = +(tc.match(/^(\d+)/) || [])[1] || 600;
  return tc.includes('/') ? 'daily' : base < 180 ? 'bullet' : base < 600 ? 'blitz' : 'rapid';
}
function expectedRating(acc, ownElo, kind) {
  if (!ownElo) return null;
  const rapid = kind === 'rapid' || kind === 'daily';
  const toLi = r => rapid ? interp(interp(r, CG_CC_RAPID, CG_CC_BLITZ), CG_CC, CG_LI_RAPID) : interp(r, CG_CC, CG_LI_BLITZ);
  const fromLi = l => rapid ? interp(interp(l, CG_LI_RAPID, CG_CC), CG_CC_BLITZ, CG_CC_RAPID) : interp(l, CG_LI_BLITZ, CG_CC);
  const L = toLi(ownElo), [a, b] = TYPICAL[rapid ? 'rapid' : 'blitz'];
  const typ = Math.max(40, Math.min(95, a + b * L / 1000));
  const adj = Math.max(-800, Math.min(800, 20 * (acc - typ)));
  // Convert the change in Lichess points back to the chess.com scale.
  const value = ownElo + (fromLi(L + adj) - fromLi(L));
  return { value: Math.max(100, Math.round(value / 10) * 10), typical: typ };
}
// Lichess's published game-accuracy method (volatility-weighted mean + harmonic mean).
function lichessAccuracy(G) {
  const wp = G.ev.map(e => winPct(Math.max(-1000, Math.min(1000, e.cp))));
  const n = wp.length, ws = Math.max(2, Math.min(8, Math.floor((n - 1) / 10)));
  const windows = [];
  for (let k = 0; k < Math.min(ws, n) - 2; k++) windows.push(wp.slice(0, ws));
  for (let k = 0; k + ws <= n; k++) windows.push(wp.slice(k, k + ws));
  const sd = xs => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
  const weights = windows.map(w => Math.max(0.5, Math.min(12, sd(w))));
  const per = { w: [], b: [] };
  for (let i = 1; i < n; i++) {
    const col = G.moves[i].color;
    let before = col === 'w' ? wp[i - 1] : 100 - wp[i - 1], after = col === 'w' ? wp[i] : 100 - wp[i];
    if (G.cls[i] === 'best' || G.cls[i] === 'book' || (G.cls[i] === 'brilliant' && G.loss[i] === 0)) after = Math.max(after, before); // engine's own move: no loss from eval noise
    const acc = after >= before ? 100 : Math.max(0, Math.min(100, 103.1668100711649 * Math.exp(-0.04354415386753951 * (before - after)) - 3.166924740191411 + 1));
    per[col].push([acc, weights[i - 1] ?? 1]);
  }
  const out = {};
  for (const col of ['w', 'b']) {
    const xs = per[col];
    if (!xs.length) { out[col] = 0; continue; }
    const weighted = xs.reduce((a, [x, w]) => a + x * w, 0) / xs.reduce((a, [, w]) => a + w, 0);
    const harmonic = xs.length / xs.reduce((a, [x]) => a + 1 / Math.max(x, 1), 0);
    out[col] = (weighted + harmonic) / 2;
  }
  return out;
}
const moveAcc = loss => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
function fmtEval(e) {
  if (!e) return '';
  if (e.mateFor) return e.mateIn === 0 ? '#' : (e.mateFor === 'b' ? '-' : '') + 'M' + e.mateIn;
  const v = e.cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}
const uciObj = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
function tryMove(fen, uci) { const c = new Chess(fen); return c.move(uciObj(uci)); }
function pvSan(fen, pv, max = 6) {
  const c = new Chess(fen), out = [];
  let num = +fen.split(' ')[5] || 1;
  for (const u of pv.slice(0, max)) {
    const m = c.move(uciObj(u)); if (!m) break;
    if (m.color === 'w') out.push(num + '. ' + m.san);
    else { out.push((out.length ? '' : num + '... ') + m.san); num++; }
  }
  return out.join(' ');
}

/* ---------------- PGN parsing ---------------- */
function parsePgn(text) {
  let clean = text.replace(/\r/g, '');
  const clocks = [...clean.replace(/^\[.*\]$/gm, '').matchAll(/\[%clk\s+([\d:.]+)\]/g)].map(m => m[1].split(':').reduce((a, b) => a * 60 + +b, 0));
  clean = clean.replace(/\{[^}]*\}/g, ' ').replace(/\$\d+/g, ' ');
  let prev; do { prev = clean; clean = clean.replace(/\([^()]*\)/g, ' '); } while (clean !== prev);
  const c = new Chess();
  if (!c.load_pgn(clean, { sloppy: true })) throw new Error("That PGN couldn't be read. Copy the whole PGN, including the [Event …] header lines.");
  const headers = c.header();
  const hist = c.history({ verbose: true });
  if (!hist.length) throw new Error('This game has no moves.');
  const startFen = headers.FEN || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const r = new Chess(startFen), fens = [startFen], moves = [null];
  for (const h of hist) { moves.push(r.move(h.san)); fens.push(r.fen()); }
  const tc = (headers.TimeControl || '').match(/^(\d+)(?:\+(\d+))?/);
  const base = tc ? +tc[1] : null, inc = tc && tc[2] ? +tc[2] : 0;
  const spent = [null];
  if (clocks.length === hist.length && base) {
    for (let i = 1; i <= hist.length; i++) {
      const prevC = i <= 2 ? base : clocks[i - 3];
      spent.push(Math.max(0, prevC - clocks[i - 1] + (i > 2 ? inc : 0)));
    }
  }
  return { headers, fens, moves, sans: moves.slice(1).map(m => m.san), clocks: clocks.length === hist.length ? clocks : null, spent: spent.length > 1 ? spent : null, base };
}

/* ---------------- Opening detection ---------------- */
function ecoInfo(url) {
  if (!url || !url.includes('/openings/')) return null;
  const slug = decodeURIComponent(url.split('/openings/')[1]);
  const name = slug.replace(/-?\d+\..*$/, '').replace(/\.+$/, '').replace(/-/g, ' ').trim();
  const m = slug.match(/(\d+)\.(\.\.)?([A-Za-z0-9+#=-]+)$/);
  let tail = null;
  if (m) {
    const toks = m[3].replace(/O-O-O/g, 'OOO').replace(/O-O/g, 'OO').split('-').map(t => t.replace('OOO', 'O-O-O').replace('OO', 'O-O'));
    const startPly = +m[1] * 2 - (m[2] ? 0 : 1);
    tail = { endPly: startPly + toks.length - 1, last: toks[toks.length - 1] };
  }
  return { name, tail };
}
function matchLibrary(sans) {
  let best = null;
  for (const op of window.OPENINGS) {
    const line = op.moves.split(' ');
    let k = 0; while (k < line.length && k < sans.length && strip(line[k]) === strip(sans[k])) k++;
    if (k >= 2 && (!best || k > best.len)) best = { op, len: k, line };
  }
  return best;
}
function suggestOpening(sans, color) {
  let best = null;
  for (const op of window.OPENINGS) {
    if (op.side !== color) continue;
    const line = op.moves.split(' ');
    let k = 0; while (k < line.length && k < sans.length && strip(line[k]) === strip(sans[k])) k++;
    if (!best || k > best.k) best = { op, k };
  }
  return best && best.k >= 1 ? best.op : window.OPENINGS.find(o => o.side === color);
}

/* ---------------- Classification & explanations ---------------- */
function phaseOf(fen, ply) {
  if (ply <= 20) return 'opening';
  const board = fen.split(' ')[0];
  let mat = 0; for (const ch of board) { const v = VAL[ch.toLowerCase()]; if (v && ch.toLowerCase() !== 'p') mat += v; }
  return mat <= 20 ? 'endgame' : 'middlegame';
}

// After the move, can the opponent take one of the mover's pieces (knight or bigger)
// and come out ahead in material? If so, the move gives up material: a sacrifice.
function findSacrifice(fenAfter, m) {
  const c = new Chess(fenAfter);
  const gotBack = m.captured ? VAL[m.captured] : 0;
  let best = null;
  for (const r of c.moves({ verbose: true })) {
    if (!r.captured || VAL[r.captured] < 3) continue;
    const val = VAL[r.captured];
    let lost = val;
    if (VAL[r.piece] < val) lost = val - VAL[r.piece];          // taken by a cheaper piece: loses material even if defended
    else {                                                      // otherwise only a loss if we can't take back
      c.move(r);
      const canRecapture = c.moves({ verbose: true }).some(x => x.to === r.to);
      c.undo();
      if (canRecapture) continue;
    }
    if (lost - gotBack >= 2 && (!best || lost > best.lost)) best = { lost, piece: r.captured, sq: r.to };
  }
  return best;
}

function classifyAll(G) {
  const { fens, moves, ev } = G;
  G.cls = [null]; G.loss = [null]; G.acc = [null]; G.info = [null]; G.sac = [null];
  for (let i = 1; i < fens.length; i++) {
    const m = moves[i], b = ev[i - 1], a = ev[i];
    const sgn = m.color === 'w' ? 1 : -1;
    const loss = Math.max(0, winPct(sgn * b.cp) - winPct(sgn * a.cp));
    const uci = m.from + m.to + (m.promotion || '');
    const isBest = b.best && (b.best === uci || (b.best.length === 5 && b.best.slice(0, 4) === uci.slice(0, 4) && !m.promotion));
    let c;
    if (i <= G.bookPlies) c = 'book';
    else if (isBest || m.san.includes('#')) c = 'best';
    else if (loss < 2) c = 'excellent';
    else if (loss < 5) c = 'good';
    else if (loss < 10) c = 'inaccuracy';
    else if (loss < 20) c = 'mistake';
    else c = 'blunder';
    // A clearly winning position thrown away counts as a missed win.
    if ((c === 'mistake' || c === 'blunder') && winPct(sgn * b.cp) >= 85 && winPct(sgn * a.cp) <= 60) c = 'miss';
    if (c !== 'best' && b.mateFor === m.color && a.mateFor !== m.color && winPct(sgn * a.cp) < 90 && !BAD.has(c)) c = 'mistake';
    // Brilliant: a strong move (best or nearly) that sacrifices material, played when
    // the game wasn't already won, and which still leaves the mover at least equal.
    let sac = null;
    if ((c === 'best' || c === 'excellent') && i > G.bookPlies && !m.san.includes('#') &&
        winPct(sgn * b.cp) < 90 && winPct(sgn * a.cp) >= 45 && (sac = findSacrifice(fens[i], m))) c = 'brilliant';
    const top = c === 'best' || (c === 'brilliant' && isBest);
    G.sac.push(c === 'brilliant' ? sac : null);
    G.cls.push(c); G.loss.push(top ? 0 : loss); G.acc.push(c === 'book' || top ? 100 : moveAcc(loss));
  }
  for (let i = 1; i < fens.length; i++) G.info.push(explain(G, i));
  G.accuracy = lichessAccuracy(G);
}

function explain(G, i) {
  const m = G.moves[i], b = G.ev[i - 1], a = G.ev[i], cls = G.cls[i], loss = G.loss[i];
  const fb = G.fens[i - 1], fa = G.fens[i];
  const opp = m.color === 'w' ? 'b' : 'w';
  const tags = [];
  const bestSan = b.best ? (tryMove(fb, b.best) || {}).san : null;
  const bm = b.best ? tryMove(fb, b.best) : null;
  const out = [];
  if (m.san.includes('+')) tags.push('check');
  if (cls === 'book') {
    const note = G.lib && i <= G.lib.len ? G.lib.op.notes[i - 1] : null;
    out.push(`A book move from the ${esc(G.openingName || 'opening')}.`);
    if (note) out.push(esc(note));
  } else if (cls === 'brilliant') {
    const sc = G.sac[i];
    out.push(`Brilliant! You give up your ${NAME[sc.piece]} on ${sc.sq}, and the engine says it works.`);
    out.push(loss === 0 ? 'It is also the engine’s top choice.' : `The engine slightly preferred <b>${esc(bestSan)}</b>, but this sacrifice is just as strong.`);
    if (a.pv.length) out.push(`Main line: <span class="line">${esc(pvSan(fa, a.pv, 8))}</span>`);
  } else if (cls === 'best') {
    out.push(m.san.includes('#') ? 'Checkmate!' : 'This is the engine’s top choice.');
    if (m.san.includes('+') && !m.san.includes('#')) out.push('It also gives check, so your opponent has fewer options.');
    if (i > 1 && BAD.has(G.cls[i - 1])) { out.push('It punishes your opponent’s mistake.'); tags.push('punished'); }
  } else {
    let reason = '';
    if (a.mateFor === opp && b.mateFor !== opp) {
      reason = `This allows a forced mate in ${a.mateIn}: <span class="line">${esc(pvSan(fa, a.pv, 8))}</span>`; tags.push('allowsMate');
    } else if (b.mateFor === m.color && a.mateFor !== m.color) {
      reason = `You had a forced mate in ${b.mateIn}, starting with <b>${esc(bestSan)}</b>.`; tags.push('missedMate');
    } else if (loss >= 5) {
      const rm = a.pv[0] ? tryMove(fa, a.pv[0]) : null;
      const isTrade = m.captured && rm && rm.captured && VAL[m.captured] >= VAL[rm.captured];
      if (rm && rm.captured && VAL[rm.captured] >= 3 && !isTrade) {
        reason = `This loses material: ${opp === 'w' ? 'White' : 'Black'} answers <b>${esc(rm.san)}</b>, winning your ${NAME[rm.captured]} on ${rm.to}.`;
        tags.push('hung');
      } else if (bm && bm.captured && (!m.captured || VAL[bm.captured] > VAL[m.captured])) {
        reason = `You missed <b>${esc(bestSan)}</b>, which wins the ${NAME[bm.captured]} on ${bm.to}.`; tags.push('missedTactic');
      } else if (bm && bm.san.includes('+')) {
        reason = `<b>${esc(bestSan)}</b> was a strong, forcing check.`; tags.push('missedCheck');
      } else if (rm && rm.san.includes('+')) {
        reason = `It lets your opponent play the strong check <b>${esc(rm.san)}</b>.`; tags.push('allowsCheck');
      } else {
        reason = `<b>${esc(bestSan)}</b> keeps a better position.`; tags.push('positional');
      }
      if (i > 1 && BAD.has(G.cls[i - 1])) { tags.push('missedPunish'); reason += ' Your opponent had just made a mistake, and this was the moment to punish it.'; }
    } else {
      reason = bestSan ? `A good move, but <b>${esc(bestSan)}</b> was slightly better.` : 'A reasonable move.';
    }
    out.push(reason);
    if (bestSan && loss >= 2) out.push(`Best line: <span class="line">${esc(pvSan(fb, b.pv, 8))}</span>`);
  }
  if (bm && bm.san.includes('+') && cls !== 'best' && cls !== 'brilliant' && cls !== 'book' && loss >= 5 && !tags.includes('missedCheck')) tags.push('missedCheck');
  return { html: out.join(' '), tags, bestSan, phase: phaseOf(fb, i) };
}

/* ---------------- Board rendering ---------------- */
function drawBoard(el, fen, o = {}) {
  const c = new Chess(fen), grid = c.board(), flip = !!o.flip;
  let checkSq = null;
  if (c.in_check()) for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const p = grid[r][f]; if (p && p.type === 'k' && p.color === c.turn()) checkSq = 'abcdefgh'[f] + (8 - r); }
  const tg = new Map((o.targets || []).map(t => [t.to, t]));
  let h = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const file = flip ? 7 - f : f, rank = flip ? r + 1 : 8 - r, sq = 'abcdefgh'[file] + rank;
    const p = grid[8 - rank][file];
    const cl = ['sq', (file + rank) % 2 ? 'd' : 'l'];
    if (o.last && (o.last.from === sq || o.last.to === sq)) cl.push('last');
    if (o.sel === sq) cl.push('sel');
    if (o.bad === sq) cl.push('bad');
    if (sq === checkSq) cl.push('chk');
    if (tg.has(sq)) cl.push('tgt', p ? 'cap' : '');
    h += `<div class="${cl.join(' ')}" data-sq="${sq}">`;
    if (f === 0) h += `<span class="coord rk">${rank}</span>`;
    if (r === 7) h += `<span class="coord fl">${'abcdefgh'[file]}</span>`;
    if (p) h += `<i class="pc ${p.color}${p.type.toUpperCase()}"></i>`;
    if (o.badge && o.badge.sq === sq) h += `<span class="bdg b-${o.badge.cls} badge-on-board">${CLS[o.badge.cls].sym}</span>`;
    h += '</div>';
  }
  const xy = sq => { const file = sq.charCodeAt(0) - 97, rank = +sq[1]; return [(flip ? 7 - file : file) + .5, (flip ? rank - 1 : 8 - rank) + .5]; };
  let svg = '';
  for (const a of o.arrows || []) {
    const [x1, y1] = xy(a.from), [x2, y2] = xy(a.to);
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
    const ex = x2 - ux * .42, ey = y2 - uy * .42, px = -uy, py = ux;
    svg += `<g opacity="${a.op || .82}" fill="${a.color}" stroke="${a.color}"><line x1="${x1 + ux * .15}" y1="${y1 + uy * .15}" x2="${ex}" y2="${ey}" stroke-width=".17" stroke-linecap="round"/>` +
      `<polygon points="${x2 - ux * .08},${y2 - uy * .08} ${ex + px * .3},${ey + py * .3} ${ex - px * .3},${ey - py * .3}" stroke="none"/></g>`;
  }
  el.innerHTML = h + `<svg class="arrows" viewBox="0 0 8 8">${svg}</svg>`;
  el.classList.toggle('click', !!o.onClick);
  el.onclick = e => { const s = e.target.closest('.sq'); if (s && o.onClick) o.onClick(s.dataset.sq); };
}

// Click-to-move helper shared by "Try again" and opening practice.
function picker(el, fen, flip, extra, onMove) {
  let sel = null;
  const redraw = (bad) => {
    const c = new Chess(fen);
    const targets = sel ? c.moves({ square: sel, verbose: true }) : [];
    drawBoard(el, fen, { ...extra, flip, sel, targets, bad, onClick: sq => {
      const cc = new Chess(fen);
      if (sel && targets.some(t => t.to === sq)) {
        const mv = cc.move({ from: sel, to: sq, promotion: 'q' }); sel = null; onMove(mv); return;
      }
      const p = cc.get(sq);
      sel = p && p.color === cc.turn() ? (sel === sq ? null : sq) : null;
      redraw();
    }});
  };
  redraw();
  return { redraw };
}

/* ======================= REVIEW VIEW ======================= */
let G = null, ply = 0, flip = false, runToken = 0, retry = null;

function setStatus(msg, isErr) { const el = $('gamesStatus'); el.textContent = msg; el.className = 'small ' + (isErr ? 'err' : 'muted'); }

async function fetchGames(user) {
  setStatus('Loading games…'); $('gamesList').innerHTML = '';
  try {
    const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`);
    if (r.status === 404) throw new Error(`No chess.com player called “${user}”.`);
    if (!r.ok) throw new Error('chess.com returned an error (' + r.status + '). Try again in a minute.');
    const arch = (await r.json()).archives || [];
    if (!arch.length) throw new Error('This player has no games yet.');
    let games = [];
    for (const url of arch.slice(-3).reverse()) {
      const g = await (await fetch(url)).json();
      games = games.concat((g.games || []).filter(x => x.rules === 'chess' && x.pgn));
      if (games.length >= 30) break;
    }
    games.sort((a, b) => b.end_time - a.end_time);
    games = games.slice(0, 40);
    store.set('mm-user', user);
    setStatus(`${games.length} recent games. Click one to review it.`);
    const drawRes = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);
    $('gamesList').innerHTML = games.map((g, i) => {
      const me = g.white.username.toLowerCase() === user.toLowerCase() ? 'w' : 'b';
      const mine = me === 'w' ? g.white : g.black, opp = me === 'w' ? g.black : g.white;
      const res = mine.result === 'win' ? 'W' : drawRes.has(mine.result) ? 'D' : 'L';
      const op = ecoInfo(g.eco);
      const d = new Date(g.end_time * 1000);
      return `<li data-i="${i}" tabindex="0"><span class="res ${res}">${res}</span>
        <span>vs <b>${esc(opp.username)}</b> (${esc(opp.rating)}) · as ${me === 'w' ? 'White' : 'Black'}</span>
        <span class="when">${esc(d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}<br>${esc(g.time_class)}</span>
        <span class="meta">${esc(op ? op.name : 'Unknown opening')}</span></li>`;
    }).join('');
    $('gamesList').onclick = e => { const li = e.target.closest('li'); if (!li) return; const g = games[+li.dataset.i];
      startReview(g.pgn, g.white.username.toLowerCase() === user.toLowerCase() ? 'w' : 'b', g.accuracies || null); };
    $('gamesList').onkeydown = e => { if (e.key === 'Enter') e.target.click(); };
  } catch (err) {
    setStatus(err.message && !/fetch/i.test(err.message) ? err.message : 'Couldn’t reach chess.com. Check your internet connection.', true);
  }
}

async function startReview(pgn, color, official = null) {
  $('pgnErr').textContent = '';
  let game;
  try { game = parsePgn(pgn); } catch (e) { $('pgnErr').textContent = e.message; return; }
  if (color === 'auto') {
    const u = (store.get('mm-user') || '').toLowerCase();
    color = u && (game.headers.Black || '').toLowerCase() === u ? 'b' : 'w';
  }
  const token = ++runToken;
  G = { ...game, myColor: color, ev: [], official };
  const lib = matchLibrary(G.sans);
  const eco = ecoInfo(G.headers.ECOUrl);
  let book = lib ? lib.len : 0;
  if (eco && eco.tail && G.sans[eco.tail.endPly - 1] && strip(G.sans[eco.tail.endPly - 1]) === strip(eco.tail.last)) book = Math.max(book, eco.tail.endPly);
  G.lib = lib; G.bookPlies = book;
  G.openingName = eco && eco.name ? eco.name : lib ? lib.op.name : (G.headers.Opening || null);
  flip = color === 'b'; ply = 0; retry = null;

  const depth = +$('depth').value;
  $('reviewArea').hidden = true; $('progress').hidden = false;
  $('progBar').style.width = '0';
  $('progText').textContent = 'Starting engine…';
  const t0 = performance.now();
  try {
    for (let i = 0; i < G.fens.length; i++) {
      const e = await evaluate(G.fens[i], depth);
      if (token !== runToken) return;
      G.ev.push(e);
      const done = (i + 1) / G.fens.length;
      const secs = (performance.now() - t0) / 1000 / (i + 1) * (G.fens.length - i - 1);
      $('progBar').style.width = (done * 100).toFixed(1) + '%';
      $('progText').textContent = `${engineName ? engineName + ' · ' : ''}Analysing move ${Math.ceil(i / 2) || 1} of ${Math.ceil((G.fens.length - 1) / 2)} · about ${Math.ceil(secs)}s left`;
    }
  } catch (e) {
    $('progText').textContent = location.protocol === 'file:'
      ? 'The engine can’t start from a file:// page. Open the app with start.command (see README).'
      : 'The chess engine failed to start: ' + e.message;
    return;
  }
  classifyAll(G);
  $('progress').hidden = true; $('reviewArea').hidden = false;
  $('hero').hidden = $('loader').hidden = true; $('reviewBar').hidden = false;
  const hd = G.headers, nm = (n, e) => `${n || '?'}${e ? ` (${e})` : ''}`;
  $('gameTitle').textContent = `${nm(hd.White, hd.WhiteElo)} vs ${nm(hd.Black, hd.BlackElo)} · ${hd.Result || ''}`;
  showPanel('report'); $('pt-report').scrollTop = 0;
  renderReport(); go(0);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function moveLabel(i) { const m = G.moves[i]; const n = Math.ceil(i / 2); return m.color === 'w' ? `${n}. ${m.san}` : `${n}... ${m.san}`; }

function go(p) {
  if (!G) return;
  ply = Math.max(0, Math.min(G.fens.length - 1, p));
  retry = null;
  renderBoard(); renderMoveInfo(); renderMoveListCur(); drawGraph();
}

function renderBoard() {
  const e = G.ev[ply], arrows = [];
  const showBest = $('showBest').checked;
  if (ply > 0) {
    const b = G.ev[ply - 1], c = G.cls[ply];
    if (showBest && b.best && c !== 'best' && c !== 'book' && G.loss[ply] > 0) arrows.push({ ...uciObj(b.best), color: '#3fae5a' });
  }
  if (showBest && e.best && (ply === 0 || G.cls[ply] === 'best' || G.cls[ply] === 'book' || G.loss[ply] === 0)) arrows.push({ ...uciObj(e.best), color: '#4a90d9', op: .55 });
  const m = G.moves[ply];
  drawBoard($('reviewBoard'), G.fens[ply], { flip, last: m, arrows, badge: m ? { sq: m.to, cls: G.cls[ply] } : null });
  // eval bar
  const wp = e.mateFor ? (e.mateFor === 'w' ? 100 : 0) : winPct(e.cp);
  $('evalFill').style.height = wp + '%';
  $('evalBar').classList.toggle('flip', flip);
  const num = $('evalNum'); num.textContent = fmtEval(e).replace('+', '');
  const whiteAhead = wp >= 50;
  num.className = (whiteAhead !== flip) ? '' : 'top';
  num.style.color = whiteAhead ? '#2b2a28' : '#f3f0e8';
  // players
  const H = G.headers;
  const pl = col => `<span>${col === 'w' ? '○' : '●'} ${esc(col === 'w' ? H.White : H.Black) || (col === 'w' ? 'White' : 'Black')} <span class="rt">${esc(col === 'w' ? H.WhiteElo || '' : H.BlackElo || '')}</span>${col === G.myColor ? ' <span class="rt">(you)</span>' : ''}</span><span class="acc">${G.accuracy[col].toFixed(1)}%${G.ratings && G.ratings[col].expected ? ' · played like ' + G.ratings[col].expected.value : ''}</span>`;
  $('pTop').innerHTML = pl(flip ? 'w' : 'b');
  $('pBot').innerHTML = pl(flip ? 'b' : 'w');
}

function renderMoveInfo() {
  const el = $('moveInfo');
  if (ply === 0) {
    const r = G.headers.Result || '*';
    el.innerHTML = `<div class="verdict">Starting position</div>
      <p>${esc(G.headers.White || 'White')} vs ${esc(G.headers.Black || 'Black')} · ${esc(r)}${G.headers.Termination ? ' · ' + esc(G.headers.Termination) : ''}</p>
      <p class="muted">Step through with ← → or click any move. Green arrows show the better move when a move wasn't the best.</p>`;
    return;
  }
  const m = G.moves[ply], c = G.cls[ply], inf = G.info[ply];
  const mine = m.color === G.myColor;
  let time = '';
  if (G.spent && G.spent[ply] != null) time = ` · ${G.spent[ply] < 10 ? G.spent[ply].toFixed(1) : Math.round(G.spent[ply])}s on this move`;
  el.innerHTML = `<div class="verdict"><span class="bdg b-${c}">${CLS[c].sym}</span><span>${esc(moveLabel(ply))}</span><span class="t-${c}">${CLS[c].label}</span></div>
    <p>${inf.html}</p>
    <p class="muted small">Evaluation ${esc(fmtEval(G.ev[ply - 1]))} → ${esc(fmtEval(G.ev[ply]))}${time}${mine ? '' : ' · opponent’s move'}</p>
    <div class="acts">${BAD.has(c) && G.ev[ply - 1].best ? `<button class="btn primary" id="tryAgain">Try to find a better move</button>` : ''}
    ${ply < G.fens.length - 1 ? `<button class="btn" id="nextBad">Next mistake →</button>` : ''}</div>`;
  const t = $('tryAgain'); if (t) t.onclick = startRetry;
  const nb = $('nextBad'); if (nb) nb.onclick = () => {
    for (let i = ply + 1; i < G.fens.length; i++) if (BAD.has(G.cls[i]) && G.moves[i].color === G.myColor) return go(i);
    nb.textContent = 'No more mistakes'; nb.disabled = true;
  };
}

function startRetry() {
  const p = ply, fen = G.fens[p - 1], best = G.ev[p - 1], mover = G.moves[p].color, board = $('reviewBoard');
  let tries = 0;
  retry = { p };
  const msg = (t) => {
    $('moveInfo').innerHTML = `<div class="verdict">Find a better move</div><p>${t}</p>
      <div class="acts"><button class="btn" id="rShow">Show answer</button><button class="btn" id="rBack">Back to review</button></div>`;
    $('rShow').onclick = () => {
      retry = null;
      drawBoard(board, fen, { flip, last: G.moves[p - 1], arrows: [{ ...uciObj(best.best), color: '#3fae5a' }] });
      msg(`The best move was <b class="t-best">${esc(G.info[p].bestSan)}</b>. Line: <span class="line">${esc(pvSan(fen, best.pv, 8))}</span>`);
      $('rShow').remove();
    };
    $('rBack').onclick = () => go(p);
  };
  const pick = () => picker(board, fen, flip, { last: G.moves[p - 1] }, onTry);
  async function onTry(mv) {
    tries++;
    const c = new Chess(fen); c.move(mv);
    drawBoard(board, c.fen(), { flip, last: mv });
    const uci = mv.from + mv.to;
    if (best.best && best.best.slice(0, 4) === uci) return msg(`<b class="t-best">Correct! ${esc(mv.san)}</b> is the best move.`);
    msg('Checking with the engine\u2026');
    const e = await evaluate(c.fen(), 11);
    if (!retry || retry.p !== p) return;
    const sgn = mover === 'w' ? 1 : -1;
    const loss = Math.max(0, winPct(sgn * best.cp) - winPct(sgn * e.cp));
    if (loss < 5) return msg(`<b class="t-best">Good find! ${esc(mv.san)}</b> is almost as good as the engine's move, ${esc(G.info[p].bestSan)}.`);
    const hint = tries >= 2 ? `Hint: move your ${NAME[tryMove(fen, best.best).piece]}.` : 'Look at checks, captures and threats first.';
    msg(`<b class="t-mistake">${esc(mv.san)}</b> isn't it (${esc(fmtEval(e))}). ${hint} Click a piece to try again.`);
    pick();
  }
  msg(`${mover === 'w' ? 'White' : 'Black'} to move. Click a piece, then the square it should go to. (You played ${esc(G.moves[p].san)}.)`);
  pick();
}

function renderMoveList() {
  let h = '';
  const startBlack = G.moves[1].color === 'b';
  for (let i = 1; i < G.fens.length; i++) {
    const m = G.moves[i];
    if (m.color === 'w' || (i === 1 && startBlack)) h += `<span class="n">${Math.ceil(i / 2)}.</span>`;
    if (i === 1 && startBlack) h += '<span></span>';
    const c = G.cls[i];
    h += `<span class="m" data-p="${i}"><span>${esc(m.san)}</span>${c === 'excellent' || c === 'good' ? '' : `<span class="bdg b-${c}" title="${CLS[c].label}">${CLS[c].sym}</span>`}</span>`;
  }
  $('moveList').innerHTML = h;
  $('moveList').onclick = e => { const m = e.target.closest('.m'); if (m) go(+m.dataset.p); };
  $('openingName').textContent = G.openingName || '';
}
// On a wide screen the board stays in view (sticky); on a phone, scroll back up to it.
function showBoard() { if (matchMedia('(max-width: 900px)').matches) $('reviewBoard').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
function showPanel(name) {
  document.querySelectorAll('.ptab').forEach(t => t.classList.toggle('on', t.dataset.pt === name));
  $('pt-report').hidden = name !== 'report'; $('pt-moves').hidden = name !== 'moves';
  if (name === 'moves' && G) renderMoveListCur();
}
document.querySelectorAll('.ptab').forEach(t => t.onclick = () => showPanel(t.dataset.pt));
$('newGame').onclick = () => {
  $('hero').hidden = $('loader').hidden = false; $('reviewBar').hidden = $('reviewArea').hidden = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

function renderMoveListCur() {
  document.querySelectorAll('#moveList .m').forEach(x => x.classList.toggle('cur', +x.dataset.p === ply));
  const cur = document.querySelector('#moveList .m.cur');
  if (cur) { const box = $('moveList'); const t = cur.offsetTop - box.offsetTop; if (t < box.scrollTop || t > box.scrollTop + box.clientHeight - 30) box.scrollTop = t - 60; }
}

function drawGraph() {
  const el = $('graph'); if (!G || !el.clientWidth) return;
  const W = el.clientWidth, H = el.clientHeight, N = G.fens.length - 1 || 1;
  const pts = G.ev.map((e, i) => [i / N * W, H * (1 - (e.mateFor ? (e.mateFor === 'w' ? 1 : 0) : winPct(e.cp) / 100))]);
  const area = `M0,${H} ` + pts.map(p => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ` L${W},${H} Z`;
  const dots = G.cls.map((c, i) => i && BAD.has(c) && c !== 'inaccuracy' ? `<circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="${G.moves[i].color === G.myColor ? 4.5 : 3}" fill="var(--c-${c})" stroke="#fff" stroke-width="1"/>` : '').join('');
  const x = ply / N * W;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#2b2a28"/><path d="${area}" fill="#f3f0e8"/>
    <line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#888" stroke-dasharray="3 3" stroke-width="1"/>
    <line x1="${x}" x2="${x}" y1="0" y2="${H}" stroke="var(--accent)" stroke-width="2"/>${dots}</svg>`;
}
const graphRO = new ResizeObserver(() => drawGraph());
graphRO.observe($('graph'));
$('graph').onclick = e => { if (!G) return; const r = $('graph').getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * (G.fens.length - 1))); };

/* ---------------- Report: summary, coaching, checks, opening, key moments ---------------- */
// If the PGN has no ratings (some pasted PGNs), fetch each player's current chess.com rating.
function computeRatings() {
  const H = G.headers, R = G.ratings || (G.ratings = { w: {}, b: {} });
  for (const col of ['w', 'b']) {
    const elo = +(col === 'w' ? H.WhiteElo : H.BlackElo) || 0;
    if (elo) { R[col].elo = elo; R[col].src = 'game'; }
    R[col].moves = G.cls.filter((c, i) => i && G.moves[i].color === col && c !== 'book').length;
  }
  // Prefer chess.com's own accuracy when the game was reviewed there.
  const A = G.official ? { w: +G.official.white, b: +G.official.black } : G.accuracy;
  for (const col of ['w', 'b']) {
    const opp = col === 'w' ? 'b' : 'w';
    R[col].expected = R[col].moves >= 8 ? expectedRating(A[col], R[col].elo, ratingKind(H)) : null;
  }
}
function renderRatings() {
  computeRatings();
  const me = G.myColor, them = me === 'w' ? 'b' : 'w', R = G.ratings;
  const name = col => esc(col === 'w' ? G.headers.White || 'White' : G.headers.Black || 'Black');
  $('ratingsBox').innerHTML = [me, them].map(col => {
    const r = R[col], ex = r.expected, diff = ex && r.elo ? ex.value - r.elo : null;
    return `<div class="rcard"><div class="rname">${col === 'w' ? '\u25CB' : '\u25CF'} ${name(col)} <span class="small muted">${col === me ? '(you)' : '(opponent)'}</span></div>
      <div class="rrow"><span class="small muted">chess.com rating${r.src === 'now' ? ' (current)' : r.src === 'manual' ? ' (entered)' : ''}</span>${r.elo ? `<b>${r.elo}</b>` : r.pending ? '<b>\u2026</b>' : `<input class="rin" data-col="${col}" inputmode="numeric" placeholder="Enter" aria-label="Rating">`}</div>
      <div class="rrow"><span class="small muted">Played like</span><b>${ex ? ex.value : '\u2014'}</b></div>
      <div class="rrow"><span class="small muted">Accuracy (this app)</span><b>${G.accuracy[col].toFixed(1)}%</b></div>
      ${G.official ? `<div class="rrow"><span class="small muted">Accuracy (chess.com)</span><b>${(+G.official[col === 'w' ? 'white' : 'black']).toFixed(1)}%</b></div>` : ''}
      <div class="small">${r.moves < 8 ? 'Too few moves to estimate' : !r.elo ? 'Enter this player\u2019s rating to estimate' : `<span class="${diff >= 0 ? 't-best' : 't-mistake'}">${diff >= 0 ? '+' : ''}${diff}</span> vs their rating <span class="muted">(typical accuracy at this rating: ${ex.typical.toFixed(0)}%)</span>`}</div></div>`;
  }).join('');
  $('ratingsNote').textContent = `"Played like" starts from the player's own rating and moves it up or down depending on how their accuracy compares with what's typical at that rating. "Typical" comes from 11,400 games in the Lichess open database, with ratings converted using the ChessGoals comparison table. ${G.official ? 'This game was reviewed on chess.com, so its official accuracy is used.' : `Accuracy: ${engineName || 'Stockfish'}, Lichess method. Other sites use their own formulas, so expect differences of a few points.`}`;
  if (ply != null) renderBoard();
  $('ratingsBox').onchange = e => {
    const inp = e.target.closest('.rin'); if (!inp) return;
    const v = parseInt(inp.value, 10);
    if (v >= 100 && v <= 3500) { G.ratings[inp.dataset.col].elo = v; G.ratings[inp.dataset.col].src = 'manual'; renderRatings(); }
  };
}
// If the PGN has no ratings (some pasted PGNs), fetch each player's current chess.com rating.
async function fillMissingRatings() {
  const g = G, H = g.headers;
  const kind = 'chess_' + ratingKind(H);
  for (const col of ['w', 'b']) {
    const user = col === 'w' ? H.White : H.Black, R = g.ratings[col];
    if (R.elo || !user || !/chess\.com/i.test(H.Site || '')) continue;
    R.pending = true;
    try {
      const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/stats`);
      const st = r.ok ? (await r.json())[kind] : null;
      const cur = st && st.last && st.last.rating;
      if (cur) { R.elo = cur; R.src = 'now'; }
    } catch {}
    R.pending = false;
    if (g !== G) return;
    renderRatings();
  }
}

function renderReport() {
  renderMoveList();
  const me = G.myColor, them = me === 'w' ? 'b' : 'w';
  const count = col => { const o = {}; ORDER.forEach(k => o[k] = 0); G.cls.forEach((c, i) => { if (i && G.moves[i].color === col) o[c]++; }); return o; };
  const cm = count(me), co = count(them);
  const name = col => esc(col === 'w' ? G.headers.White || 'White' : G.headers.Black || 'Black');
  $('summary').innerHTML = `<h3>Game summary</h3>
    <h3 class="rhead">Player ratings</h3>
    <div class="ratings" id="ratingsBox"></div>
    <p class="small muted" id="ratingsNote"></p>`;

  // ---- move breakdown: how many moves of each type each player made
  const total = col => G.cls.filter((c, i) => i && G.moves[i].color === col).length;
  const maxN = Math.max(1, ...ORDER.map(k => Math.max(cm[k], co[k])));
  const cell = (k, col, n, cls) => n
    ? `<td class="${cls}"><button class="cnt" data-cls="${k}" data-col="${col}" title="Show ${col === me ? 'your' : 'their'} ${CLS[k].label.toLowerCase()} moves">${n}</button></td>`
    : `<td class="${cls} zero">0</td>`;
  $('breakdown').innerHTML = `<h3>Move breakdown</h3>
    <p class="small muted">${total(me)} moves by you, ${total(them)} by your opponent. Click a number to step through those moves.</p>
    <table class="stats bd"><thead><tr><th></th><th class="me">You</th><th>Opp.</th><th class="barcol"></th></tr></thead><tbody>
    ${ORDER.map(k => `<tr class="${cm[k] || co[k] ? '' : 'dim'}"><td><span class="bdg b-${k}">${CLS[k].sym}</span> ${CLS[k].label}</td>
      ${cell(k, me, cm[k], 'me')}${cell(k, them, co[k], '')}
      <td class="barcol"><i class="bar b-${k}" style="width:${Math.round(100 * cm[k] / maxN)}%"></i></td></tr>`).join('')}
    </tbody></table>`;
  const cyc = {};

  renderRatings();
  fillMissingRatings();

  // ---- coaching tips
  const mine = [], tagged = t => mine.filter(i => G.info[i].tags.includes(t));
  for (let i = 1; i < G.fens.length; i++) if (G.moves[i].color === me) mine.push(i);
  const bad = mine.filter(i => BAD.has(G.cls[i]));
  const serious = mine.filter(i => ['mistake', 'blunder', 'miss'].includes(G.cls[i]));
  const lbl = arr => arr.slice(0, 4).map(i => `<button class="link" data-go="${i}">${esc(moveLabel(i))}</button>`).join(', ');
  const tips = [];
  if (tagged('hung').length) tips.push(`<b>Losing pieces (${tagged('hung').length}).</b> You let your opponent win a piece at ${lbl(tagged('hung'))}. Before every move, ask: “What can my opponent capture after this?” Also check which pieces the moving piece was defending.`);
  if (tagged('allowsMate').length) tips.push(`<b>King safety.</b> At ${lbl(tagged('allowsMate'))} you allowed a forced mate. Look at every check your opponent has before you move. A pawn move like h3 or h6 gives your king an escape square and prevents back-rank mates.`);
  if (tagged('missedMate').length) tips.push(`<b>Missed checkmate.</b> At ${lbl(tagged('missedMate'))} you had a forced mate. When your opponent's king is exposed, check every forcing move: checks first, then captures, then threats.`);
  if (tagged('missedTactic').length) tips.push(`<b>Missed tactics (${tagged('missedTactic').length}).</b> At ${lbl(tagged('missedTactic'))} you could have won material. Spend 10–15 minutes a day on puzzles (chess.com Puzzles or Puzzle Rush) to spot these faster.`);
  if (tagged('missedPunish').length) tips.push(`<b>Punish mistakes.</b> At ${lbl(tagged('missedPunish'))} your opponent had just gone wrong and you didn't take advantage. When they play a surprising move, ask what it allows before you reply.`);
  const ph = p => serious.filter(i => G.info[i].phase === p);
  if (ph('opening').length) tips.push(`<b>Opening.</b> You went wrong early at ${lbl(ph('opening'))}. Follow the principles: control the centre, develop knights and bishops, castle early and don't move the same piece twice. Then study a line in <button class="link" data-lesson="1">Learn openings</button>.`);
  if (ph('middlegame').length >= 2) tips.push(`<b>Middlegame.</b> Most of your errors came in the middlegame. Before each move, find your worst-placed piece and improve it, and check your opponent's threats first.`);
  if (ph('endgame').length) tips.push(`<b>Endgame.</b> You lost value in the endgame at ${lbl(ph('endgame'))}. In endgames, bring your king to the centre, push passed pawns, and put rooks behind passed pawns.`);
  if (G.spent) {
    const fast = serious.filter(i => G.spent[i] != null && G.spent[i] < 3);
    const late = serious.filter(i => G.clocks && G.base && G.clocks[i - 1] < G.base * 0.1);
    if (fast.length) tips.push(`<b>Slow down.</b> You spent less than 3 seconds on ${fast.length} of your mistakes (${lbl(fast)}). Take a few seconds on every move that changes the position, especially captures and checks.`);
    if (late.length >= 2) tips.push(`<b>Time trouble.</b> ${late.length} mistakes came with under 10% of your clock left. Play the opening faster and save your time for the critical moments.`);
  }
  if (!serious.length) tips.unshift(`<b>Clean game!</b> You made no mistakes or blunders. ${cm.inaccuracy ? 'To improve further, look at your inaccuracies below.' : 'Excellent play.'}`);
  const worst = mine.filter(i => G.cls[i] !== 'book').sort((a, b) => G.loss[b] - G.loss[a])[0];
  if (worst && G.loss[worst] >= 10) tips.push(`<b>Turning point.</b> Your costliest move was <button class="link" data-go="${worst}">${esc(moveLabel(worst))}</button>. ${esc(G.info[worst].bestSan || '')} was the move to play.`);
  $('coach').innerHTML = `<h3>Coach's suggestions</h3><ul class="tips">${tips.map(t => `<li>${t}</li>`).join('')}</ul>`;

  // ---- checks
  const given = mine.filter(i => G.moves[i].san.includes('+'));
  const recv = G.cls.map((c, i) => i).filter(i => i && G.moves[i].color === them && G.moves[i].san.includes('+'));
  const missedChk = tagged('missedCheck');
  const badChecks = given.filter(i => BAD.has(G.cls[i]));
  $('checksCard').innerHTML = `<h3>Checks</h3>
    <p>You gave <b>${given.length}</b> check${given.length === 1 ? '' : 's'}${given.length ? ': ' + given.map(i => `<button class="link" data-go="${i}">${esc(G.moves[i].san)}</button>`).join(' ') : ''}. You were checked <b>${recv.length}</b> time${recv.length === 1 ? '' : 's'}.</p>
    ${missedChk.length ? `<p><b class="t-mistake">Strong checks you missed:</b> ${missedChk.map(i => `<button class="link" data-go="${i}">${esc(moveLabel(i))}</button> (${esc(G.info[i].bestSan)})`).join(', ')}. Checks are forcing, so always look at every check you have first.</p>` : '<p>You didn’t miss any important checks.</p>'}
    ${badChecks.length ? `<p><b class="t-inaccuracy">Checks that didn't help:</b> ${badChecks.map(i => `<button class="link" data-go="${i}">${esc(moveLabel(i))}</button>`).join(', ')}. A check only helps if it improves your position. “Patzer sees a check, patzer gives a check.”</p>` : ''}`;

  // ---- opening
  let oh = `<h3>Opening</h3><p><b>${esc(G.openingName || 'Unknown opening')}</b>${G.headers.ECO ? ` <span class="muted">(${esc(G.headers.ECO)})</span>` : ''}</p>`;
  oh += G.bookPlies ? `<p>Both players followed known theory for ${Math.ceil(G.bookPlies / 2)} move${G.bookPlies > 2 ? 's' : ''}.</p>` : '<p>The game left known opening theory right away.</p>';
  if (G.lib && G.lib.len < G.lib.line.length && G.lib.len < G.sans.length) {
    const k = G.lib.len, who = (k % 2 === 0 ? 'w' : 'b') === me ? 'You' : 'Your opponent';
    oh += `<p>${who} left the ${esc(G.lib.op.name)} main line at <b>${esc(moveLabel(k + 1))}</b>. The main line continues with <b>${esc(G.lib.line[k])}</b>.</p>`;
  }
  const lesson = G.lib && G.lib.op.side === me ? G.lib.op : suggestOpening(G.sans, me);
  oh += `<p>Recommended lesson: <button class="link" data-lesson="${esc(lesson.id)}">${esc(lesson.name)}</button> (for ${me === 'w' ? 'White' : 'Black'}).</p>`;
  $('openingCard').innerHTML = oh;

  // ---- key moments
  $('keyMoments').innerHTML = `<h3>Your key moments</h3>` + (bad.length ? `<ul class="km">${bad.map(i =>
    `<li data-go="${i}"><span class="bdg b-${G.cls[i]}">${CLS[G.cls[i]].sym}</span><span><span class="mv">${esc(moveLabel(i))}</span> <span class="t-${G.cls[i]}">${CLS[G.cls[i]].label}</span><br><span class="small muted">Best was ${esc(G.info[i].bestSan || '?')}</span></span></li>`).join('')}</ul>` : '<p class="muted">No inaccuracies, mistakes or blunders. Well played!</p>');

  document.querySelectorAll('.reportcol').forEach(rc => rc.onclick = e => {
    const k = e.target.closest('[data-cls]');
    if (k) {
      const key = k.dataset.cls + k.dataset.col;
      const list = G.cls.map((c, i) => i && c === k.dataset.cls && G.moves[i].color === k.dataset.col ? i : 0).filter(Boolean);
      cyc[key] = ((cyc[key] ?? -1) + 1) % list.length;
      go(list[cyc[key]]); showBoard(); return;
    }
    const g = e.target.closest('[data-go]'); if (g) { go(+g.dataset.go); showBoard(); return; }
    const l = e.target.closest('[data-lesson]'); if (l) openLesson(l.dataset.lesson === '1' ? lesson.id : l.dataset.lesson);
  });
}

/* ---------------- Review wiring ---------------- */
$('userForm').onsubmit = e => { e.preventDefault(); const u = $('username').value.trim(); if (u) fetchGames(u); };
$('pgnGo').onclick = () => { const t = $('pgnInput').value.trim(); if (!t) { $('pgnErr').textContent = 'Paste a PGN first.'; return; } startReview(t, $('pgnColor').value); };
$('navFirst').onclick = () => go(0);
$('navPrev').onclick = () => go(ply - 1);
$('navNext').onclick = () => go(ply + 1);
$('navLast').onclick = () => G && go(G.fens.length - 1);
$('flip').onclick = () => { flip = !flip; if (G) go(ply); };
$('showBest').onchange = () => G && renderBoard();
const savedUser = store.get('mm-user'); if (savedUser) $('username').value = savedUser;
if (location.protocol === 'file:') setStatus('Note: open this app with start.command (see README). The engine can’t run from a file:// page.', true);

/* ======================= LEARN VIEW ======================= */
let OP = null, lply = 0, practice = null;

function renderOpList() {
  const q = $('opSearch').value.trim().toLowerCase();
  const list = window.OPENINGS.filter(o => !q || o.name.toLowerCase().includes(q) || o.eco.toLowerCase().includes(q) || o.moves.toLowerCase().includes(q));
  const grp = (side, title) => { const xs = list.filter(o => o.side === side); return xs.length ? `<div class="opgroup">${title}</div>` + xs.map(o =>
    `<button class="opitem ${OP && OP.id === o.id ? 'on' : ''}" data-id="${o.id}">${esc(o.name)}<small>${esc(o.eco)} · ${esc(o.moves.split(' ').slice(0, 4).join(' '))}…</small></button>`).join('') : ''; };
  $('opList').innerHTML = grp('w', 'Openings for White') + grp('b', 'Openings for Black') || '<p class="muted small">No match.</p>';
}
$('opList').onclick = e => { const b = e.target.closest('.opitem'); if (b) selectOp(b.dataset.id); };
$('opSearch').oninput = renderOpList;

function selectOp(id) { OP = window.OPENINGS.find(o => o.id === id) || window.OPENINGS[0]; lply = 0; practice = null; $('practiceMsg').hidden = true; renderOpList(); renderLearn(); }
function lineFen(n) { const c = new Chess(); const mv = OP.moves.split(' '); let last = null; for (let i = 0; i < n; i++) last = c.move(mv[i]); return { fen: c.fen(), last }; }

function renderLearn() {
  const mv = OP.moves.split(' ');
  const { fen, last } = lineFen(lply);
  const lflip = OP.side === 'b';
  if (practice) {
    const myTurn = (lply % 2 === 0 ? 'w' : 'b') === OP.side;
    if (myTurn && lply < mv.length) picker($('learnBoard'), fen, lflip, { last, arrows: practice.hint ? [{ ...lineMove(lply), color: '#3fae5a' }] : [] }, onPracticeMove);
    else drawBoard($('learnBoard'), fen, { flip: lflip, last });
  } else {
    const arrows = lply < mv.length ? [{ ...lineMove(lply), color: '#4a90d9', op: .6 }] : [];
    drawBoard($('learnBoard'), fen, { flip: lflip, last, arrows });
  }
  let chips = '';
  mv.forEach((s, i) => { if (i % 2 === 0) chips += `<span class="num">${i / 2 + 1}.</span>`; chips += `<span data-l="${i + 1}" class="${i + 1 === lply ? 'cur' : ''}">${practice && i >= lply ? '…' : esc(s)}</span>`; });
  const note = lply === 0 ? 'Press ▶ to step through the main line, or click <b>Practise this line</b> to play it from memory.' :
    (OP.notes[lply - 1] ? esc(OP.notes[lply - 1]) : `<span class="muted">${esc(Math.ceil(lply / 2) + (lply % 2 ? '. ' : '... ') + mv[lply - 1])}</span>`);
  $('opInfo').innerHTML = `<h2>${esc(OP.name)}</h2><p class="muted small">ECO ${esc(OP.eco)} · you play ${OP.side === 'w' ? 'White' : 'Black'}</p>
    <h3>Key ideas</h3><ul>${OP.ideas.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <h3>Main line</h3><div class="opmoves">${chips}</div>
    <div class="note">${practice ? (lply < mv.length ? 'Practice mode: play the book move for your side.' : 'Line complete!') : note}</div>`;
}
function lineMove(n) { const c = new Chess(lineFen(n).fen); const m = c.move(OP.moves.split(' ')[n]); return { from: m.from, to: m.to }; }
$('opInfo').onclick = e => { const s = e.target.closest('[data-l]'); if (s && !practice) { lply = +s.dataset.l; renderLearn(); } };

function startPractice() {
  practice = { errors: 0, hint: false };
  lply = 0;
  $('practiceMsg').hidden = false; $('practiceMsg').className = 'practicemsg';
  $('practiceMsg').textContent = `You play ${OP.side === 'w' ? 'White' : 'Black'}. Click a piece, then its square.`;
  $('practice').textContent = 'Restart practice';
  autoReply();
}
function autoReply() {
  const mv = OP.moves.split(' ');
  if (lply < mv.length && (lply % 2 === 0 ? 'w' : 'b') !== OP.side) { renderLearn(); setTimeout(() => { if (!practice) return; lply++; renderLearn(); finishCheck(); }, 450); }
  else { renderLearn(); finishCheck(); }
}
function finishCheck() {
  if (practice && lply >= OP.moves.split(' ').length) {
    const m = $('practiceMsg'); m.className = 'practicemsg ok';
    m.textContent = practice.errors ? `Line complete with ${practice.errors} wrong tr${practice.errors === 1 ? 'y' : 'ies'}. Practise again until it's automatic!` : 'Perfect! You played the whole line from memory.';
    $('practice').textContent = 'Practise again';
  }
}
function onPracticeMove(m) {
  const mv = OP.moves.split(' '), expected = mv[lply], msg = $('practiceMsg');
  if (strip(m.san) === strip(expected)) {
    practice.hint = false; practice.tries = 0;
    lply++;
    msg.className = 'practicemsg ok';
    msg.textContent = `Correct: ${m.san}. ${OP.notes[lply - 1] || ''}`;
    autoReply();
  } else {
    practice.errors++;
    const tries = (practice.tries = (practice.tries || 0) + 1);
    const want = new Chess(lineFen(lply).fen).move(expected);
    msg.className = 'practicemsg no';
    msg.textContent = tries >= 2 ? `Not quite. The book move is ${expected} (shown with the green arrow).` : `${m.san} isn't the book move here. Hint: move a ${NAME[want.piece]}.`;
    if (tries >= 2) { practice.hint = true; practice.tries = 0; }
    renderLearn();
  }
}
$('practice').onclick = startPractice;
const lstep = d => { if (practice) { practice = null; $('practiceMsg').hidden = true; $('practice').textContent = 'Practise this line'; } lply = Math.max(0, Math.min(OP.moves.split(' ').length, lply + d)); renderLearn(); };
$('lFirst').onclick = () => lstep(-99); $('lPrev').onclick = () => lstep(-1); $('lNext').onclick = () => lstep(1); $('lLast').onclick = () => lstep(99);

function openLesson(id) { showView('learn'); selectOp(id); window.scrollTo({ top: 0, behavior: 'smooth' }); }

/* ---------------- Tabs & keyboard ---------------- */
function showView(v) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.view === v));
  document.querySelectorAll('.view').forEach(s => s.classList.toggle('on', s.id === 'view-' + v));
  if (v === 'review') drawGraph();
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => showView(t.dataset.view));
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const learn = $('view-learn').classList.contains('on');
  const map = learn ? { ArrowLeft: () => lstep(-1), ArrowRight: () => lstep(1), Home: () => lstep(-99), End: () => lstep(99) }
    : { ArrowLeft: () => go(ply - 1), ArrowRight: () => go(ply + 1), Home: () => go(0), End: () => G && go(G.fens.length - 1), f: () => $('flip').click() };
  if (map[e.key]) { e.preventDefault(); map[e.key](); }
});

selectOp('italian');
// Decorative board on the start page: the Italian Game, with the engine's idea as an arrow.
drawBoard($('heroBoard'), 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
  { last: { from: 'f1', to: 'c4' }, badge: { sq: 'c4', cls: 'best' }, arrows: [{ from: 'f3', to: 'g5', color: '#3fae5a' }] });
}
