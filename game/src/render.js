// Everything the player sees: the forge, the falling letters, the crucible,
// the word tray, the HUD and the four screens. Pure drawing: it reads the
// engine state and paints it on the canvas, and reports the clickable button
// rectangles so main.js can route mouse clicks.
import { FIELD_W, FIELD_H, CRUCIBLE_Y, CRUCIBLE_W, TRAY_MAX, ROUND_SECONDS } from './engine.js';
import { isWord } from './words.js';

const TITLE_FONT = 'Georgia, "Times New Roman", serif';
const UI_FONT = 'Verdana, Geneva, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let buttons = {};

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = canvas.clientWidth || FIELD_W;
    const ch = canvas.clientHeight || FIELD_H;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    scale = Math.min(cw / FIELD_W, ch / FIELD_H);
    offsetX = (cw - FIELD_W * scale) / 2;
    offsetY = (ch - FIELD_H * scale) / 2;
  }

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function drawBackground(t, screen) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#17110c';
    ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    // Furnace glow from below.
    const glow = ctx.createRadialGradient(FIELD_W / 2, FIELD_H + 120, 60, FIELD_W / 2, FIELD_H + 120, 720);
    glow.addColorStop(0, 'rgba(255, 122, 26, 0.34)');
    glow.addColorStop(0.5, 'rgba(180, 60, 10, 0.14)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    // Brick courses.
    ctx.strokeStyle = 'rgba(255, 160, 80, 0.05)';
    ctx.lineWidth = 2;
    for (let y = 120; y < FIELD_H; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD_W, y); ctx.stroke();
    }
    // Rising ambient embers.
    for (let i = 0; i < 26; i++) {
      const seed = i * 137.5;
      const speed = 12 + (i % 5) * 7;
      const y = FIELD_H - ((t * speed + seed * 7) % (FIELD_H + 40));
      const x = (seed * 3.7) % FIELD_W + Math.sin(t * 0.7 + i) * 18;
      const a = 0.10 + 0.22 * (1 - y / FIELD_H);
      ctx.fillStyle = `rgba(255, ${150 + (i % 3) * 30}, 40, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLetterTile(x, y, ch, ember, slag, rot, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    const s = size || 46;
    const half = s / 2;
    ctx.shadowColor = ember ? 'rgba(255, 140, 30, 0.9)' : slag ? 'rgba(0,0,0,0.8)' : 'rgba(255, 120, 40, 0.45)';
    ctx.shadowBlur = ember ? 22 : 12;
    const g = ctx.createLinearGradient(0, -half, 0, half);
    if (slag) { g.addColorStop(0, '#4a4a52'); g.addColorStop(1, '#232328'); }
    else if (ember) { g.addColorStop(0, '#ffd27a'); g.addColorStop(0.55, '#ff9a2a'); g.addColorStop(1, '#e85d04'); }
    else { g.addColorStop(0, '#fff3d6'); g.addColorStop(0.55, '#ffd98a'); g.addColorStop(1, '#f0a832'); }
    ctx.fillStyle = g;
    rr(ctx, -half, -half, s, s, 9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = slag ? '#111' : 'rgba(120, 50, 0, 0.55)';
    ctx.lineWidth = 2;
    rr(ctx, -half, -half, s, s, 9);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    rr(ctx, -half + 4, -half + 4, s - 8, 10, 5);
    ctx.fill();
    ctx.fillStyle = slag ? '#cfcfd6' : '#4a2400';
    ctx.font = `bold ${Math.round(s * 0.58)}px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, 0, 2);
    ctx.restore();
  }

  function drawCrucible(x, t) {
    const y = CRUCIBLE_Y;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 110, 20, 0.8)';
    ctx.shadowBlur = 24;
    const g = ctx.createLinearGradient(0, y, 0, y + 58);
    g.addColorStop(0, '#8a5a2b');
    g.addColorStop(0.5, '#5d3a1a');
    g.addColorStop(1, '#2e1c0d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + CRUCIBLE_W, y);
    ctx.lineTo(x + CRUCIBLE_W - 16, y + 52);
    ctx.lineTo(x + 16, y + 52);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // Molten rim.
    const rim = ctx.createLinearGradient(x, 0, x + CRUCIBLE_W, 0);
    rim.addColorStop(0, '#ffcf5e');
    rim.addColorStop(0.5, '#ff7a1a');
    rim.addColorStop(1, '#ffcf5e');
    ctx.fillStyle = rim;
    rr(ctx, x - 8, y - 6, CRUCIBLE_W + 16, 14, 7);
    ctx.fill();
    // Handles.
    ctx.strokeStyle = '#c98f4e';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(x - 4, y + 18, 12, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + CRUCIBLE_W + 4, y + 18, 12, Math.PI * 1.5, Math.PI * 0.5); ctx.stroke();
    // Glow pulse inside the pot.
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    ctx.fillStyle = `rgba(255, ${120 + Math.round(80 * pulse)}, 20, ${0.25 + 0.3 * pulse})`;
    rr(ctx, x + 10, y + 2, CRUCIBLE_W - 20, 10, 5);
    ctx.fill();
    ctx.restore();
  }

  function drawTray(s, t) {
    const y = 716;
    const slot = 52;
    const gap = 8;
    const totalW = TRAY_MAX * slot + (TRAY_MAX - 1) * gap;
    const x0 = 56;
    ctx.save();
    ctx.font = `bold 15px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffcf8a';
    ctx.fillText('WORD TRAY — catch letters, then FORGE', x0, y - 10);
    for (let i = 0; i < TRAY_MAX; i++) {
      const x = x0 + i * (slot + gap);
      ctx.fillStyle = 'rgba(255, 190, 110, 0.10)';
      rr(ctx, x, y, slot, slot, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 190, 110, 0.35)';
      ctx.lineWidth = 1.5;
      rr(ctx, x, y, slot, slot, 8);
      ctx.stroke();
      const tile = s.tray[i];
      if (tile) {
        const bob = Math.sin(t * 4 + i) * 1.5;
        drawLetterTile(x + slot / 2, y + slot / 2 + bob, tile.ch, tile.ember, tile.slag, 0, 44);
      }
    }
    // Buttons. The FORGE button pulses when the tray already holds a word
    // the chain accepts, so the player can see "forge now" at a glance.
    const by = y + 2;
    buttons.forge = { x: 1010, y: by, w: 150, h: 48 };
    buttons.drop = { x: 830, y: by, w: 160, h: 48 };
    const trayText = s.tray.map((tile) => tile.ch).join('');
    const need = s.wordsForged.length ? s.wordsForged[s.wordsForged.length - 1].slice(-1) : null;
    const canForge = s.tray.length >= 3 && !s.tray.some((tile) => tile.slag)
      && isWord(trayText) && (!need || trayText[0] === need);
    drawButton(buttons.forge, '⚒ FORGE', '#ff7a1a', '#fff3d6', s.tray.length >= 3, canForge, t);
    drawButton(buttons.drop, '⌫ DROP', '#3a3f4a', '#c9c9d4', s.tray.length > 0, false, t);
    ctx.fillStyle = '#9a8a76';
    ctx.font = `13px ${UI_FONT}`;
    ctx.fillText('ENTER = forge   •   BACKSPACE = drop last letter', x0, y + slot + 22);
    ctx.restore();
  }

  function drawButton(r, label, bg, fg, enabled, pulse, t) {
    ctx.save();
    ctx.globalAlpha = enabled ? 1 : 0.45;
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, bg);
    g.addColorStop(1, '#2a1a0c');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(255, 120, 30, 0.5)';
    ctx.shadowBlur = enabled ? (pulse ? 16 + 12 * Math.sin(t * 6) : 14) : 0;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 210, 140, 0.6)';
    ctx.lineWidth = 1.5;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = `bold 17px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
    ctx.restore();
  }

  function drawHud(s) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, FIELD_W, 62);
    ctx.fillStyle = '#ffd98a';
    ctx.font = `bold 26px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`SCORE  ${s.score}`, 24, 32);
    ctx.font = `bold 15px ${UI_FONT}`;
    ctx.fillStyle = '#ffb35e';
    ctx.fillText(`BEST ${Math.max(s.best, s.score)}`, 24, 52);
    // Timer bar.
    const tw = 360;
    const tx = FIELD_W / 2 - tw / 2;
    const frac = Math.max(0, s.timeLeft / ROUND_SECONDS);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    rr(ctx, tx, 16, tw, 16, 8); ctx.fill();
    ctx.fillStyle = frac > 0.25 ? '#ff9a2a' : '#ff3b1f';
    if (frac > 0) { rr(ctx, tx, 16, tw * frac, 16, 8); ctx.fill(); }
    ctx.fillStyle = '#fff3d6';
    ctx.font = `bold 18px ${UI_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(s.timeLeft)}s`, FIELD_W / 2, 46);
    // Chain + level, right.
    ctx.textAlign = 'right';
    ctx.fillStyle = s.chain >= 2 ? '#ffd23e' : '#ffcf8a';
    ctx.font = `bold 22px ${UI_FONT}`;
    ctx.fillText(s.chain >= 2 ? `🔥 CHAIN ×${s.chain}` : 'CHAIN ×0', FIELD_W - 24, 28);
    ctx.fillStyle = '#c9b18a';
    ctx.font = `15px ${UI_FONT}`;
    ctx.fillText(`LEVEL ${s.level}  •  ${s.wordsForged.length} WORDS FORGED`, FIELD_W - 24, 50);
    ctx.restore();
  }

  function drawChainTarget(s, need) {
    ctx.save();
    const y = 76;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 19px ${UI_FONT}`;
    if (need) {
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText('NEXT WORD MUST START WITH', FIELD_W / 2 - 40, y);
      ctx.save();
      ctx.shadowColor = 'rgba(255, 150, 40, 0.9)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ff9a2a';
      ctx.font = `bold 30px ${UI_FONT}`;
      ctx.fillText(`“${need}”`, FIELD_W / 2 + 178, y);
      ctx.restore();
      ctx.fillStyle = '#ffcf8a';
      ctx.font = `15px ${UI_FONT}`;
      ctx.fillText('— the last letter of your last forged word. Chain it for +15 per link!', FIELD_W / 2, y + 26);
    } else {
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText('FORGE ANY WORD (3+ LETTERS) TO LIGHT THE CHAIN', FIELD_W / 2, y);
    }
    ctx.restore();
  }

  function drawBanner(s) {
    const b = s.banner;
    if (!b) return;
    const a = b.t < 0.15 ? b.t / 0.15 : b.t > 2.6 ? Math.max(0, (3.2 - b.t) / 0.6) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    const y = 300;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = b.kind === 'good' ? 'rgba(255, 180, 40, 0.9)' : b.kind === 'bad' ? 'rgba(255, 60, 20, 0.9)' : 'rgba(255, 200, 120, 0.6)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = b.kind === 'good' ? '#ffd23e' : b.kind === 'bad' ? '#ff6a4a' : '#ffe9b0';
    ctx.font = `bold 44px ${TITLE_FONT}`;
    ctx.fillText(b.text, FIELD_W / 2, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3d6';
    ctx.font = `18px ${UI_FONT}`;
    ctx.fillText(b.sub, FIELD_W / 2, y + 40);
    ctx.restore();
  }

  function drawForgedLog(s) {
    if (!s.wordsForged.length) return;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffcf8a';
    ctx.font = `bold 14px ${UI_FONT}`;
    ctx.fillText('FORGED:', 24, 130);
    ctx.font = `15px ${UI_FONT}`;
    const recent = s.wordsForged.slice(-6);
    recent.forEach((w, i) => {
      const prev = s.wordsForged[s.wordsForged.indexOf(w) - 1];
      const linked = prev ? w[0] === prev[prev.length - 1] : false;
      ctx.fillStyle = linked ? '#ffd23e' : '#e8d9b8';
      ctx.fillText(`${linked ? '⛓ ' : '• '}${w}`, 24, 154 + i * 22);
    });
    ctx.restore();
  }

  function panel(x, y, w, h, title) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 8, 5, 0.82)';
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 170, 80, 0.55)';
    ctx.lineWidth = 2;
    rr(ctx, x, y, w, h, 14);
    ctx.stroke();
    if (title) {
      ctx.fillStyle = '#ffcf5e';
      ctx.font = `bold 20px ${UI_FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(title, x + 22, y + 34);
    }
    ctx.restore();
  }

  function drawTitle(s, t) {
    // Demo letters drifting along the top band, clear of the title and panel.
    for (let i = 0; i < 7; i++) {
      const ch = 'FORGE'[i % 5];
      const x = 120 + i * 160 + Math.sin(t * 0.5 + i * 2) * 12;
      const y = 34 + ((t * 14 + i * 52) % 52);
      drawLetterTile(x, y, ch, i % 3 === 0, false, Math.sin(t + i) * 0.12, 40);
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(255, 130, 20, 0.9)';
    ctx.shadowBlur = 34;
    ctx.fillStyle = '#ffcf5e';
    ctx.font = `bold 92px ${TITLE_FONT}`;
    ctx.fillText('EMBER FORGE', FIELD_W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `italic 26px ${TITLE_FONT}`;
    ctx.fillText('Catch the falling letters. Forge the words. Chain them or melt.', FIELD_W / 2, 196);
    ctx.restore();

    panel(150, 232, 980, 300, 'HOW TO PLAY — the twist is the chain');
    ctx.save();
    ctx.fillStyle = '#f5e6c8';
    ctx.font = `17px ${UI_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const lines = [
      '1.  Letters rain from the furnace. Steer the crucible with ← → or the mouse and catch them.',
      '2.  Caught letters fill your word tray (8 slots). Press ENTER or ⚒ FORGE to forge the word.',
      '3.  A forged word must be a real word of 3+ letters — a wrong word MELTS and the chain breaks.',
      '4.  THE TWIST — THE CHAIN: after your first word, every new word must start with',
      '      the LAST letter of the word before it (FORGE → EMBER → ROSE …). Each link pays +15.',
      '5.  Ember letters glow gold and pay +5 each. Slag ✕ is junk — BACKSPACE to dump it.',
      '6.  90 seconds. Every 4 forged words the furnace burns hotter and letters fall faster.',
    ];
    lines.forEach((ln, i) => ctx.fillText(ln, 174, 282 + i * 32));
    ctx.fillStyle = '#ffcf8a';
    ctx.font = `bold 16px ${UI_FONT}`;
    ctx.fillText(`CONTROLS:  ← → / mouse move  •  ENTER forge  •  BACKSPACE drop  •  P pause  •  M mute  •  R restart`, 174, 500);
    ctx.restore();

    const pulse = 0.65 + 0.35 * Math.sin(t * 3);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold 26px ${UI_FONT}`;
    ctx.fillText('PRESS ENTER OR CLICK TO LIGHT THE FORGE', FIELD_W / 2, 596);
    ctx.restore();
    buttons.start = { x: FIELD_W / 2 - 130, y: 620, w: 260, h: 56 };
    drawButton(buttons.start, '⚒  START FORGING', '#ff7a1a', '#fff3d6', true);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9b18a';
    ctx.font = `15px ${UI_FONT}`;
    if (s.best > 0) ctx.fillText(`Best score so far: ${s.best}`, FIELD_W / 2, 712);
    if (s.hint) ctx.fillText(`Try a chain: ${s.hint}`, FIELD_W / 2, 738);
    ctx.fillText('A small original word game — no install, no network, just a browser.', FIELD_W / 2, 768);
    ctx.restore();
  }

  function drawPaused(s) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 6, 3, 0.72)';
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffcf5e';
    ctx.font = `bold 58px ${TITLE_FONT}`;
    ctx.fillText('PAUSED', FIELD_W / 2, 330);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `20px ${UI_FONT}`;
    ctx.fillText('Press P or click to keep forging.', FIELD_W / 2, 380);
    ctx.restore();
  }

  function drawOver(s) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(255, 130, 20, 0.8)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#ffcf5e';
    ctx.font = `bold 64px ${TITLE_FONT}`;
    ctx.fillText('THE FORGE COOLS', FIELD_W / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `italic 22px ${TITLE_FONT}`;
    ctx.fillText('Ninety seconds of fire — here is what you made of it.', FIELD_W / 2, 192);
    ctx.restore();

    panel(290, 232, 700, 300, 'ROUND RESULTS');
    ctx.save();
    ctx.fillStyle = '#f5e6c8';
    ctx.font = `20px ${UI_FONT}`;
    ctx.textAlign = 'left';
    const rows = [
      ['SCORE', String(s.score)],
      ['WORDS FORGED', String(s.wordsForged.length)],
      ['BEST CHAIN', s.bestChain >= 2 ? `×${s.bestChain}` : '— no chain yet'],
      ['LONGEST WORD', s.longestWord || '—'],
      ['BEST SCORE', String(Math.max(s.best, s.score))],
    ];
    rows.forEach(([k, v], i) => {
      ctx.fillStyle = '#c9b18a';
      ctx.fillText(k, 330, 292 + i * 40);
      ctx.fillStyle = '#ffd23e';
      ctx.font = `bold 22px ${UI_FONT}`;
      ctx.fillText(v, 640, 292 + i * 40);
      ctx.font = `20px ${UI_FONT}`;
    });
    if (s.wordsForged.length) {
      ctx.fillStyle = '#ffcf8a';
      ctx.font = `16px ${UI_FONT}`;
      ctx.fillText('Your chain:  ' + s.wordsForged.join('  →  '), 330, 500);
    }
    ctx.restore();
    buttons.again = { x: FIELD_W / 2 - 150, y: 566, w: 300, h: 56 };
    drawButton(buttons.again, '⚒  FORGE AGAIN  (R)', '#ff7a1a', '#fff3d6', true);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9b18a';
    ctx.font = `15px ${UI_FONT}`;
    ctx.fillText('Tip: plan the next word while letters fall — the chain letter is shown at the top.', FIELD_W / 2, 668);
    ctx.restore();
  }

  function draw(s, t) {
    buttons = {};
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawBackground(t, s.screen);
    ctx.save();
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
    if (s.screen === 'title') {
      drawTitle(s, t);
    } else if (s.screen === 'over') {
      drawOver(s);
    } else {
      drawHud(s);
      drawChainTarget(s, s.wordsForged.length ? s.wordsForged[s.wordsForged.length - 1].slice(-1) : null);
      drawForgedLog(s);
      // Falling letters.
      for (const L of s.letters) {
        drawLetterTile(L.x + Math.sin(L.phase) * 8, L.y, L.ch, L.ember, L.slag, L.rot, 46);
      }
      // Floor: the furnace grate.
      ctx.fillStyle = 'rgba(255, 120, 30, 0.16)';
      ctx.fillRect(0, FIELD_H - 6, FIELD_W, 6);
      drawCrucible(s.crucibleX, t);
      drawTray(s, t);
      drawBanner(s);
      if (s.screen === 'paused') drawPaused(s);
    }
    ctx.restore();
  }

  return { resize, draw, toField, buttons: () => buttons };
}
