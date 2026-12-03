# Build a Word Game People Want to Play

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/adhiejoey/makefun-word-game-20261203/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/adhiejoey/makefun-word-game-20261203/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

## Ember Forge — catch the falling letters, forge the words, chain them or melt

A small, complete, original word game that runs in desktop Chrome with no
install and no network. Letters rain from the furnace; you steer the crucible,
catch them into your word tray, and forge real words against a 90-second clock.

**The twist — the chain.** After your first forged word, every new word must
start with the *last letter* of the word before it: FORGE → EMBER → ROSE →
EAGLE … Each chained link pays +15, so the game is not just spelling — it is
planning the next word while the letters are still falling. A wrong word
melts, the letters are lost, and the chain breaks.

**More systems on screen:** glowing ember letters pay +5 each when forged,
slag ✕ tiles are junk that must be dumped with BACKSPACE, and every 4 forged
words the furnace burns hotter — letters fall faster (levels). Sounds are
synthesized live with the Web Audio API; there are no audio files.

### Rules

1. Letters fall from the furnace. Catch them with the crucible.
2. Caught letters fill the word tray (8 slots). Press ENTER or ⚒ FORGE.
3. A forged word must be a real word of 3+ letters. A wrong word melts.
4. After the first word, each new word must start with the last letter of
   the previous word — the chain. Each link pays +15.
5. Ember letters (gold, glowing) pay +5 each. Slag ✕ is junk: BACKSPACE
   dumps the last tray letter.
6. 90 seconds a round. Every 4 forged words the furnace gets hotter.

### Controls

- ← → or A / D, or the mouse — move the crucible
- ENTER (or the ⚒ FORGE button) — forge the tray word
- BACKSPACE (or ⌫ DROP) — drop the last tray letter
- P — pause · M — mute · R — restart

### How to play

Serve `game/` with any static server and open `index.html`, or run the
bundled helper:

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network requests, no install. Keyboard and mouse.

### Files

- `game/index.html` — the page (canvas + status line)
- `game/style.css` — page chrome
- `game/src/main.js` — boot, input, the one loop, screenshot staging
- `game/src/engine.js` — state, falling letters, tray, chain rule, scoring
- `game/src/render.js` — everything drawn: forge, letters, HUD, screens
- `game/src/words.js` — the forge's word list and letter picker
- `game/src/audio.js` — Web Audio synth sound effects
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…&seed=…`)
- `main.ts` — hands `game/` + `screenshots/` in with a `dossier.json`
- `screenshots/` — 4 real renders of the game (title, play, forge, results)

## License

MIT — see [LICENSE](LICENSE).
