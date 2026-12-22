// BotArena screens: Arena (live duel), Replay, Leaderboard, Version
// comparison, Developer. Every number on screen comes from runDuel /
// runRoundRobin / compareVersions — the UI only steps through logs.

import { runDuel, explainOrder, TIE_PRIORITY } from './duel-engine.js';
import { BUILT_IN_BOTS, botById } from './bots.js';
import { runRoundRobin, compareVersions } from './league-and-compare.js';
import { BOT_INTERFACE_DOC, BOT_TEMPLATE, exportDuelLogJson, importDuelLogJson, downloadDuelLog } from './developer-tools.js';

const app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const botOptions = (sel) => BUILT_IN_BOTS.map((b) =>
  `<option value="${b.id}"${b.id === sel ? ' selected' : ''}>${b.name}</option>`).join('');

// ---- shared duel viewer (arena + replay) -------------------------------
function duelView(log, step) {
  // step 0..60 walks both playings; rows before step are revealed.
  const botA = botById(log.botA), botB = botById(log.botB);
  const playing = step > 30 ? 2 : 1;
  const inPlaying = Math.min(step, 30) === step && step <= 30 ? step : step - 30;
  const rows = log.playings[playing - 1];
  const seatBots = playing === 1 ? [botA, botB] : [botB, botA];
  const cur = inPlaying > 0 ? rows[inPlaying - 1] : null;
  const score = cur ? [cur.score1, cur.score2] : [0, 0];
  const cap = cur ? [cur.cap1, cur.cap2] : [24, 24];
  const fighter = (i) => `
    <div class="fighter" style="border-color:${seatBots[i].color}">
      <h2 style="color:${seatBots[i].color}">${esc(seatBots[i].name)}</h2>
      <p class="blurb">Seat ${i + 1}${i === 0 ? ' · wins ties' : ''} — ${esc(seatBots[i].blurb)}</p>
      <div class="big">${score[i]}</div><div class="cap">points this playing</div>
      <div class="cap">capacity left ${cap[i]} / 24</div>
      <div class="bar"><i style="width:${cap[i] / 24 * 100}%;background:${seatBots[i].color}"></i></div>
    </div>`;
  const cells = rows.map((r, i) => {
    const shown = i < inPlaying;
    const winBot = r.winnerSeat ? seatBots[r.winnerSeat - 1] : null;
    return `<div class="order${i === inPlaying - 1 ? ' now' : ''}">
      <b>#${r.order.index}</b> size ${r.order.size} · ceil ${r.order.ceiling}<br>
      ${shown ? `bids ${r.bid1 ?? 'pass'} / ${r.bid2 ?? 'pass'}<br>
        ${winBot ? `<span class="win" style="color:${winBot.color}">${esc(winBot.name)} +${r.earned}</span>` : 'nobody'}`
      : 'sealed…'}</div>`;
  }).join('');
  const why = cur ? `<div class="why">Order #${cur.order.index} (size ${cur.order.size}, ceiling ${cur.order.ceiling}, cost ${cur.order.cost}):
    ${esc(explainOrder(cur, seatBots[0].name, seatBots[1].name))}</div>` : '';
  const done = step >= 60;
  const verdict = done ? `<div class="why">Duel over: <b>${esc(botA.name)} ${log.totalA} — ${log.totalB} ${esc(botB.name)}</b>
    ${log.result === 'draw' ? '· draw' : `· ${esc(botById(log.result).name)} wins`} (both seat orders added).</div>` : '';
  return `
    <div class="row"><div class="seedhash">seed <b>${log.seed}</b> · log hash <b>${log.hash}</b></div>
    <div>playing ${playing} of 2 · order ${Math.min(inPlaying, 30)} / 30 · ${esc(TIE_PRIORITY)}</div></div>
    <div class="versus">${fighter(0)}<div class="vs">VS</div>${fighter(1)}</div>
    ${why}${verdict}<div class="orders">${cells}</div>`;
}

// ---- Arena -------------------------------------------------------------
let arena = { log: runDuel(botById('taktik'), botById('sparer-v1'), 42), step: 18, timer: null };
function showArena() {
  const { log, step } = arena;
  app.innerHTML = `
    <div class="row">
      <label>Bot A <select id="botA">${botOptions(log.botA)}</select></label>
      <label>Bot B <select id="botB">${botOptions(log.botB)}</select></label>
      <label>Seed <input id="seed" type="number" value="${log.seed}" style="width:110px"></label>
      <button class="act" id="newDuel">New duel</button>
      <button class="ghost" id="back">◀ step back</button>
      <button class="act" id="play">${arena.timer ? 'Pause' : 'Play'}</button>
      <button class="ghost" id="fwd">step forward ▶</button>
      <button class="ghost" id="export">Export log JSON</button>
    </div>
    ${duelView(log, step)}`;
  const rerun = () => {
    arena.log = runDuel(botById(document.getElementById('botA').value),
      botById(document.getElementById('botB').value),
      Number(document.getElementById('seed').value) || 0);
    arena.step = 0; showArena();
  };
  document.getElementById('newDuel').onclick = rerun;
  document.getElementById('back').onclick = () => { arena.step = Math.max(0, arena.step - 1); showArena(); };
  document.getElementById('fwd').onclick = () => { arena.step = Math.min(60, arena.step + 1); showArena(); };
  document.getElementById('export').onclick = () => downloadDuelLog(arena.log);
  document.getElementById('play').onclick = () => {
    if (arena.timer) { clearInterval(arena.timer); arena.timer = null; }
    else arena.timer = setInterval(() => {
      arena.step = Math.min(60, arena.step + 1);
      if (arena.step >= 60) { clearInterval(arena.timer); arena.timer = null; }
      showArena();
    }, 650);
    showArena();
  };
}

// ---- Replay ------------------------------------------------------------
let replay = { log: runDuel(botById('marge'), botById('taktik'), 42), step: 47 };
function showReplay() {
  app.innerHTML = `
    <h2 class="screen">Replay a duel from its seed</h2>
    <p class="sub">Same seed + same bots = same log, hash included. Step through all 60 orders and read why each was won or lost.</p>
    <div class="row">
      <label>Bot A <select id="rA">${botOptions(replay.log.botA)}</select></label>
      <label>Bot B <select id="rB">${botOptions(replay.log.botB)}</select></label>
      <label>Seed <input id="rSeed" type="number" value="${replay.log.seed}" style="width:110px"></label>
      <button class="act" id="open">Open replay</button>
      <button class="ghost" id="rBack">◀</button>
      <input id="rRange" type="range" min="0" max="60" value="${replay.step}" style="flex:1">
      <button class="ghost" id="rFwd">▶</button>
    </div>
    ${duelView(replay.log, replay.step)}`;
  document.getElementById('open').onclick = () => {
    replay.log = runDuel(botById(document.getElementById('rA').value),
      botById(document.getElementById('rB').value),
      Number(document.getElementById('rSeed').value) || 0);
    replay.step = 0; showReplay();
  };
  document.getElementById('rBack').onclick = () => { replay.step = Math.max(0, replay.step - 1); showReplay(); };
  document.getElementById('rFwd').onclick = () => { replay.step = Math.min(60, replay.step + 1); showReplay(); };
  document.getElementById('rRange').oninput = (e) => { replay.step = Number(e.target.value); showReplay(); };
}

// ---- Leaderboard -------------------------------------------------------
function showLeague() {
  const { rows, seeds } = runRoundRobin(BUILT_IN_BOTS);
  app.innerHTML = `
    <h2 class="screen">Leaderboard — round-robin, both seat orders</h2>
    <p class="sub">Every pair duels on seeds ${seeds.join(', ')}; each duel plays the 30 orders twice with seats swapped. 3 points per win, 1 per draw.</p>
    <table><tr><th>#</th><th>Bot</th><th>Played</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score</th></tr>
    ${rows.map((r, i) => `<tr class="${i === 0 ? 'first' : ''}"><td>${i + 1}</td>
      <td><b style="color:${r.bot.color}">${esc(r.bot.name)}</b> — ${esc(r.bot.blurb)}</td>
      <td>${r.played}</td><td>${r.wins}</td><td>${r.draws}</td><td>${r.losses}</td>
      <td><b>${r.points}</b></td><td>${r.avgScore.toFixed(1)}</td></tr>`).join('')}
    </table>`;
}

// ---- Version comparison ------------------------------------------------
function showCompare() {
  const opponents = ['sprint', 'marge', 'taktik'].map(botById);
  const c = compareVersions(botById('sparer-v1'), botById('sparer-v2'), opponents);
  app.innerHTML = `
    <h2 class="screen">Version comparison — Sparer v1 vs Sparer v2</h2>
    <p class="sub">Both versions face the same three opponents on the same seeds (${c.seeds.join(', ')}), both seat orders. Identical tasks, honest diff.</p>
    <div class="row"><div class="seedhash">v1 total <b>${c.totalX}</b> · v2 total <b>${c.totalY}</b></div>
    <div class="diff ${c.diff >= 0 ? 'pos' : 'neg'}">${c.diff >= 0 ? '+' : ''}${c.diff} for v2</div></div>
    <table><tr><th>Opponent</th><th>Seed</th><th>Sparer v1</th><th>Sparer v2</th><th>Diff</th></tr>
    ${c.matches.map((m) => `<tr><td>${esc(m.opponent.name)}</td><td>${m.seed}</td>
      <td>${m.scoreX}</td><td>${m.scoreY}</td>
      <td class="${m.scoreY - m.scoreX >= 0 ? 'pos' : 'neg'}"><b>${m.scoreY - m.scoreX >= 0 ? '+' : ''}${m.scoreY - m.scoreX}</b></td></tr>`).join('')}
    </table>
    <h3>Orders where the result changed (${c.changedOrders.length})</h3>
    <table><tr><th>Opponent</th><th>Seed</th><th>Playing</th><th>Order</th><th>v1</th><th>v2</th></tr>
    ${c.changedOrders.slice(0, 12).map((o) => `<tr><td>${esc(o.opponent)}</td><td>${o.seed}</td>
      <td>${o.playing}</td><td>#${o.order.index} size ${o.order.size} ceil ${o.order.ceiling}</td>
      <td>${esc(o.before)}</td><td>${esc(o.after)}</td></tr>`).join('')}
    </table>`;
}

// ---- Developer ---------------------------------------------------------
function showDev() {
  const sample = runDuel(botById('taktik'), botById('sparer-v1'), 42);
  app.innerHTML = `
    <h2 class="screen">Developer — write a bot, export a duel</h2>
    <p class="sub">A bot is one JavaScript function. Paste a duel log JSON to import it into the replay (hash verified).</p>
    <div class="row" style="align-items:flex-start">
      <div style="flex:1;min-width:420px"><h3>Bot interface</h3><pre>${esc(BOT_INTERFACE_DOC)}</pre></div>
      <div style="flex:1;min-width:420px"><h3>Template</h3><pre>${esc(BOT_TEMPLATE)}</pre></div>
    </div>
    <h3>Duel log export / import</h3>
    <textarea id="logJson">${esc(exportDuelLogJson(sample).slice(0, 900))}…</textarea>
    <div class="row" style="margin-top:10px">
      <button class="act" id="dl">Download full log (seed ${sample.seed}, hash ${sample.hash})</button>
      <button class="ghost" id="imp">Import pasted log into Replay</button>
      <span id="impMsg"></span>
    </div>`;
  document.getElementById('dl').onclick = () => downloadDuelLog(sample);
  document.getElementById('imp').onclick = () => {
    try {
      replay.log = importDuelLogJson(document.getElementById('logJson').value);
      replay.step = 60; switchScreen('replay');
    } catch (e) { document.getElementById('impMsg').textContent = e.message; }
  };
}

const SCREENS = { arena: showArena, replay: showReplay, league: showLeague, compare: showCompare, dev: showDev };
function switchScreen(name) {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.screen === name));
  SCREENS[name]();
}
document.getElementById('tabs').addEventListener('click', (e) => {
  if (e.target.dataset.screen) switchScreen(e.target.dataset.screen);
});

// Screenshot presets (?shot=arena|replay|league|compare) — same screens,
// fixed seed/step so captures are reproducible.
const shot = new URLSearchParams(location.search).get('shot');
switchScreen(SCREENS[shot] ? shot : 'arena');
