// Boot and the one loop: input is read every frame, the engine advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=title|play|forge|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createEngine, createRandom, FIELD_W } from './engine.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot, hintForTitle } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const rng = createRandom(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();

const engine = createEngine(rng, {
  onSound(name, arg) {
    if (name === 'catchLetter') audio.catchLetter(arg);
    else if (name === 'slag') audio.slag();
    else if (name === 'drop') audio.drop();
    else if (name === 'forge') audio.forge(arg);
    else if (name === 'melt') audio.melt();
    else if (name === 'chainLink') audio.chainLink();
    else if (name === 'tick') audio.tick();
    else if (name === 'levelUp') audio.levelUp();
    else if (name === 'gameOver') audio.gameOver();
  },
  onStatus(text) { status.textContent = text; },
});
const s = engine.state;
try { s.best = Number.parseInt(window.localStorage.getItem('emberforge-best') ?? '0', 10) || 0; } catch { s.best = 0; }
s.hint = hintForTitle(rng);

const renderer = createRenderer(canvas);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());
// Exposed for local testing and debugging only: the live engine state.
window.__emberForge = engine;

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
let last = performance.now();
let acc = 0;

const keys = new Set();

function insideButton(b, x, y) {
  return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

function handleActivate() {
  audio.unlock();
  const b = renderer.buttons();
  if (s.screen === 'title') { audio.click(); engine.startRound(); }
  else if (s.screen === 'over') { audio.click(); engine.startRound(); }
  else if (s.screen === 'paused') { engine.pause(); }
}

function handleClick(clientX, clientY) {
  audio.unlock();
  const p = renderer.toField(clientX, clientY);
  const b = renderer.buttons();
  if (s.screen === 'play') {
    if (insideButton(b.forge, p.x, p.y)) { engine.forge(); return; }
    if (insideButton(b.drop, p.x, p.y)) { engine.dropLast(); return; }
    s.crucibleTarget = Math.max(0, Math.min(FIELD_W, p.x));
  } else {
    handleActivate();
  }
}

canvas.addEventListener('pointerdown', (e) => handleClick(e.clientX, e.clientY));
canvas.addEventListener('pointermove', (e) => {
  if (s.screen !== 'play') return;
  const p = renderer.toField(e.clientX, e.clientY);
  if (p.y > 120) s.crucibleTarget = Math.max(0, Math.min(FIELD_W, p.x));
});

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Enter' || e.code === 'Space') {
    e.preventDefault();
    if (s.screen === 'title' || s.screen === 'over') engine.startRound();
    else if (s.screen === 'play') engine.forge();
  } else if (e.code === 'Backspace') {
    e.preventDefault();
    engine.dropLast();
  } else if (e.code === 'KeyP') {
    engine.pause();
  } else if (e.code === 'KeyM') {
    audio.setMuted(!audio.isMuted());
    s.muted = audio.isMuted();
  } else if (e.code === 'KeyR') {
    if (s.screen === 'over' || s.screen === 'paused' || s.screen === 'play') engine.startRound();
  } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    if (s.screen === 'play') {
      if (keys.has('ArrowLeft') || keys.has('KeyA')) engine.moveCrucible(-1, STEP);
      if (keys.has('ArrowRight') || keys.has('KeyD')) engine.moveCrucible(1, STEP);
    }
    engine.update(STEP);
    acc -= STEP;
  }
  renderer.draw(s, now / 1000);
  requestAnimationFrame(frame);
}

if (shot) {
  stageShot(engine, renderer, shot, seed);
} else {
  status.textContent = 'Ember Forge: catch falling letters, forge words, chain them.';
  requestAnimationFrame(frame);
}
