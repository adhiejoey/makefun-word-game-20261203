// Screenshot staging: ?shot=title|play|forge|end (with &seed=N) paints one
// fixed scene instead of running the loop, twice, then sets
// window.__shotReady so a screenshot tool knows the frame is settled.
// The scenes are built from the same engine + renderer the player uses.
import { createRandom } from './engine.js';
import { sampleWordStartingWith } from './words.js';

export function stageShot(engine, renderer, shot, seed) {
  const s = engine.state;
  const rng = createRandom(seed);
  s.best = 240;
  s.hint = 'FORGE → EMBER → ROSE → EAGLE';

  if (shot === 'title') {
    s.screen = 'title';
  } else if (shot === 'play') {
    s.screen = 'play';
    s.score = 120;
    s.chain = 2;
    s.bestChain = 2;
    s.level = 2;
    s.timeLeft = 62;
    s.wordsForged = ['ASH', 'FIRE'];
    s.tray = [
      { ch: 'E', ember: true, slag: false },
      { ch: 'M', ember: false, slag: false },
      { ch: 'B', ember: false, slag: false },
    ];
    s.letters = [
      { x: 180, y: 190, vy: 0, ch: 'E', ember: true, slag: false, sway: 20, phase: 0.4, rot: -0.1 },
      { x: 420, y: 178, vy: 0, ch: 'R', ember: false, slag: false, sway: 20, phase: 1.2, rot: 0.08 },
      { x: 660, y: 240, vy: 0, ch: 'O', ember: false, slag: false, sway: 20, phase: 2.1, rot: -0.05 },
      { x: 880, y: 160, vy: 0, ch: '✕', ember: false, slag: true, sway: 20, phase: 0.9, rot: 0.12 },
      { x: 1060, y: 280, vy: 0, ch: 'S', ember: false, slag: false, sway: 20, phase: 2.8, rot: -0.12 },
      { x: 300, y: 330, vy: 0, ch: 'A', ember: true, slag: false, sway: 20, phase: 1.7, rot: 0.05 },
    ];
    s.crucibleX = 560;
  } else if (shot === 'forge') {
    s.screen = 'play';
    s.score = 210;
    s.chain = 3;
    s.bestChain = 3;
    s.level = 2;
    s.timeLeft = 47;
    s.wordsForged = ['ASH', 'EMBER', 'FIRE'];
    s.tray = [];
    s.letters = [
      { x: 240, y: 210, vy: 0, ch: 'R', ember: false, slag: false, sway: 20, phase: 0.4, rot: -0.08 },
      { x: 520, y: 185, vy: 0, ch: 'O', ember: true, slag: false, sway: 20, phase: 1.1, rot: 0.1 },
      { x: 780, y: 225, vy: 0, ch: 'S', ember: false, slag: false, sway: 20, phase: 2.2, rot: -0.06 },
      { x: 1020, y: 180, vy: 0, ch: 'E', ember: false, slag: false, sway: 20, phase: 0.7, rot: 0.14 },
    ];
    s.crucibleX = 640;
    s.banner = { text: 'FORGED! FIRE  +90', sub: 'CHAIN ×3 — next word must start with “E”', kind: 'good', t: 0.5 };
  } else if (shot === 'end') {
    s.screen = 'over';
    s.score = 340;
    s.chain = 4;
    s.bestChain = 4;
    s.level = 3;
    s.wordsForged = ['ASH', 'HEAT', 'TIDE', 'EMBER'];
    s.longestWord = 'EMBER';
  } else {
    s.screen = 'title';
  }

  // Two paints, like the kit's own staging, then the ready flag.
  renderer.draw(s, 1.2);
  renderer.draw(s, 1.2);
  window.__shotReady = true;
  return s;
}

export function hintForTitle(rng) {
  const first = sampleWordStartingWith('F', rng) || 'FORGE';
  const second = sampleWordStartingWith(first[first.length - 1], rng) || 'EMBER';
  return `${first} → ${second}`;
}
