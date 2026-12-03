// The forge itself: state, falling letters, the word tray, the chain rule,
// scoring and the 90-second round. No drawing here (see render.js) and no
// sound here (see audio.js): the engine only decides what happens and reports
// it through onSound / onStatus callbacks the main loop wires up.
import { isWord, pickLetter } from './words.js';

export const ROUND_SECONDS = 90;
export const TRAY_MAX = 8;
export const FIELD_W = 1280;
export const FIELD_H = 800;
export const CRUCIBLE_Y = 668;
export const CRUCIBLE_W = 150;
export const SPAWN_EVERY_BASE = 0.95;

/** Mulberry32: a tiny seeded RNG so ?seed=N replays the same falling letters. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createEngine(rng, hooks = {}) {
  const onSound = hooks.onSound || (() => {});
  const onStatus = hooks.onStatus || (() => {});

  const state = {
    screen: 'title', // title | play | paused | over
    score: 0,
    chain: 0,
    bestChain: 0,
    level: 1,
    wordsForged: [],
    longestWord: '',
    tray: [], // { ch, ember, slag }
    letters: [], // falling { x, y, vy, ch, ember, slag, sway, phase, rot }
    crucibleX: (FIELD_W - CRUCIBLE_W) / 2,
    crucibleTarget: null, // mouse x, when the mouse steers
    timeLeft: ROUND_SECONDS,
    spawnIn: 0.4,
    banner: null, // { text, sub, kind, t }
    shake: 0,
    best: 0,
    hint: null, // a sample chain word, set on the title screen
    elapsed: 0,
    lastTickSecond: -1,
    muted: false,
    forgedCount: 0,
  };

  function requiredLetter() {
    if (!state.wordsForged.length) return null;
    const last = state.wordsForged[state.wordsForged.length - 1];
    return last[last.length - 1];
  }

  function showBanner(text, sub, kind) {
    state.banner = { text, sub: sub || '', kind: kind || 'info', t: 0 };
  }

  function spawnLetter() {
    const need = requiredLetter();
    const trayEmpty = state.tray.length === 0;
    const roll = rng();
    let ch;
    let slag = false;
    let ember = false;
    if (roll < 0.08) {
      slag = true;
      ch = '✕';
    } else {
      ch = pickLetter(rng, trayEmpty ? need : null);
      ember = rng() < 0.12;
    }
    const speed = (150 + state.level * 22 + rng() * 40) * (1 + state.elapsed / 240);
    state.letters.push({
      x: 40 + rng() * (FIELD_W - 80),
      y: -30,
      vy: speed,
      ch, ember, slag,
      sway: 14 + rng() * 26,
      phase: rng() * Math.PI * 2,
      rot: (rng() - 0.5) * 0.35,
    });
  }

  function startRound() {
    state.screen = 'play';
    state.score = 0;
    state.chain = 0;
    state.bestChain = 0;
    state.level = 1;
    state.wordsForged = [];
    state.longestWord = '';
    state.tray = [];
    state.letters = [];
    state.timeLeft = ROUND_SECONDS;
    state.spawnIn = 0.5;
    state.banner = null;
    state.elapsed = 0;
    state.lastTickSecond = -1;
    state.forgedCount = 0;
    state.crucibleX = (FIELD_W - CRUCIBLE_W) / 2;
    state.crucibleTarget = null;
    onStatus('Round started. Catch letters, forge words, chain them.');
    showBanner('THE FORGE IS LIT', 'Catch falling letters — forge your first word!', 'info');
  }

  function endRound() {
    state.screen = 'over';
    state.letters = [];
    state.banner = null;
    if (state.score > state.best) state.best = state.score;
    try { window.localStorage.setItem('emberforge-best', String(state.best)); } catch { /* private mode */ }
    onSound('gameOver');
    onStatus(`Round over. Score ${state.score}, ${state.wordsForged.length} words forged.`);
  }

  function trayText() {
    return state.tray.map((t) => t.ch).join('');
  }

  function forge() {
    if (state.screen !== 'play') return;
    const text = trayText();
    if (state.tray.some((t) => t.slag)) {
      showBanner('SLAG IN THE TRAY!', 'Slag ✕ is not a letter — BACKSPACE to dump it.', 'bad');
      onSound('melt');
      state.shake = 10;
      return;
    }
    if (text.length < 3) {
      showBanner('TOO SHORT', 'A word needs at least 3 letters.', 'info');
      onSound('drop');
      return;
    }
    const need = requiredLetter();
    if (need && text[0] !== need) {
      showBanner('CHAIN BREAKS!', `This word must start with “${need}” — the last letter of ${state.wordsForged[state.wordsForged.length - 1]}.`, 'bad');
      onSound('melt');
      state.shake = 10;
      return;
    }
    if (!isWord(text)) {
      showBanner(`“${text}” MELTS!`, 'Not in the forge’s word list — the letters are lost.', 'bad');
      onSound('melt');
      state.shake = 14;
      state.tray = [];
      state.chain = 0;
      return;
    }
    const embers = state.tray.filter((t) => t.ember).length;
    const chainBonus = state.chain * 15;
    const gained = text.length * 10 + embers * 5 + chainBonus;
    state.score += gained;
    state.chain += 1;
    state.bestChain = Math.max(state.bestChain, state.chain);
    state.wordsForged.push(text);
    state.forgedCount += 1;
    if (text.length > state.longestWord.length) state.longestWord = text;
    const newLevel = 1 + Math.floor(state.forgedCount / 4);
    if (newLevel > state.level) {
      state.level = newLevel;
      onSound('levelUp');
    }
    showBanner(
      `FORGED! ${text}  +${gained}`,
      state.chain >= 2
        ? `CHAIN ×${state.chain} — next word must start with “${text[text.length - 1]}”`
        : `Next word must start with “${text[text.length - 1]}” — chain it for +15 each link!`,
      'good',
    );
    onSound('forge', state.chain);
    if (state.chain >= 2) onSound('chainLink');
    onStatus(`Forged ${text} for ${gained} points. Chain ${state.chain}.`);
    state.tray = [];
  }

  function dropLast() {
    if (state.screen !== 'play' || !state.tray.length) return;
    state.tray.pop();
    onSound('drop');
  }

  function update(dt) {
    if (state.screen !== 'play') return;
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 10.5 && state.timeLeft > 0) {
      const sec = Math.ceil(state.timeLeft);
      if (sec !== state.lastTickSecond) { state.lastTickSecond = sec; onSound('tick'); }
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endRound();
      return;
    }
    if (state.banner) {
      state.banner.t += dt;
      if (state.banner.t > 3.2) state.banner = null;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);

    // Crucible steering: mouse target wins, else keyboard velocity is applied by main.
    if (state.crucibleTarget !== null) {
      const dx = state.crucibleTarget - CRUCIBLE_W / 2 - state.crucibleX;
      state.crucibleX += dx * Math.min(1, dt * 14);
    }
    state.crucibleX = Math.max(8, Math.min(FIELD_W - CRUCIBLE_W - 8, state.crucibleX));

    // Spawn.
    state.spawnIn -= dt;
    const interval = Math.max(0.42, SPAWN_EVERY_BASE - state.level * 0.08);
    if (state.spawnIn <= 0) {
      spawnLetter();
      state.spawnIn = interval * (0.75 + rng() * 0.5);
    }

    // Fall + catch + floor.
    const catchTop = CRUCIBLE_Y + 6;
    for (let i = state.letters.length - 1; i >= 0; i--) {
      const L = state.letters[i];
      L.y += L.vy * dt;
      L.phase += dt * 2;
      const x = L.x + Math.sin(L.phase) * 8;
      if (L.y >= catchTop && L.y <= CRUCIBLE_Y + 46) {
        if (x > state.crucibleX - 6 && x < state.crucibleX + CRUCIBLE_W + 6) {
          state.letters.splice(i, 1);
          if (state.tray.length < TRAY_MAX) {
            state.tray.push({ ch: L.ch, ember: L.ember, slag: L.slag });
            onSound(L.slag ? 'slag' : 'catchLetter', L.ember);
          } else {
            showBanner('TRAY FULL!', 'Forge the word or BACKSPACE to drop a letter.', 'info');
          }
          continue;
        }
      }
      if (L.y > FIELD_H - 4) state.letters.splice(i, 1);
    }
  }

  function moveCrucible(dir, dt) {
    if (state.screen !== 'play') return;
    state.crucibleTarget = null;
    state.crucibleX += dir * 620 * dt;
  }

  return {
    state,
    requiredLetter,
    trayText,
    startRound,
    endRound,
    forge,
    dropLast,
    update,
    moveCrucible,
    showBanner,
    pause() {
      if (state.screen === 'play') { state.screen = 'paused'; onStatus('Paused.'); }
      else if (state.screen === 'paused') { state.screen = 'play'; onStatus('Resumed.'); }
    },
  };
}
