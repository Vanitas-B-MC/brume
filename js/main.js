/*
 * Boucle, contrôles (souris verrouillée + clavier), interface et écrans.
 */
(function (B, SND) {
  'use strict';
  const $ = (s) => document.querySelector(s);
  let g = null;
  let screen = 'title'; // title | play | pause | note | over
  let locked = false, wantLock = false, unlockedAt = 0;
  const keys = {};
  let mdx = 0, mdy = 0;
  const SENS = 0.0022;

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('hidden', s.id !== id));
    $('#hud').classList.toggle('hidden', !g || id === 'title');
  }
  function lock() {
    const cv = $('#view');
    wantLock = true;
    try { const r = cv.requestPointerLock && cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* pas de verrouillage possible */ }
  }
  function unlock() { wantLock = false; if (document.pointerLockElement) document.exitPointerLock(); }

  function start() {
    SND.start();
    g = B.newGame();
    screen = 'play';
    show(null);
    lock();
    B.say(g, 'Où suis-je… ? La brume est si épaisse.', 4);
  }
  function setPause(on) {
    if (!g || g.over) return;
    if (on && screen === 'play') { screen = 'pause'; show('pause'); SND.pause(true); unlock(); }
    else if (!on && screen === 'pause') { screen = 'play'; show(null); SND.pause(false); lock(); }
  }

  function openNote(id) {
    const n = B.NOTES[id];
    $('#noteTitle').textContent = n.title;
    $('#noteText').innerHTML = n.text.split('\n\n').map((p) => `<p>${p}</p>`).join('');
    screen = 'note';
    show('note');
  }
  function closeNote() { if (screen !== 'note') return; screen = 'play'; show(null); lock(); }

  function interact() {
    if (screen !== 'play' || !g || g.over) return;
    const t = B.target(g);
    if (t) t.act();
  }

  // ---------- HUD ----------
  function hud(target) {
    const p = g.player;
    const st = $('#status');
    const s = p.hp >= 3 ? ['Bien', 'ok'] : p.hp === 2 ? ['Blessé', 'warn'] : ['Danger', 'bad'];
    st.textContent = s[0];
    st.className = `status ${s[1]}`;
    $('#battery').style.width = `${p.battery * 100}%`;
    $('#batteryBox').classList.toggle('off', !p.flash);
    $('#stamina').style.width = `${p.stamina * 100}%`;
    $('#staminaBox').classList.toggle('tired', p.exhausted);
    $('#objective').textContent = B.objective(g);
    const inv = [...g.have].map((k) => (k === 'drink' ? `${B.ITEM_NAMES[k]} [H]` : B.ITEM_NAMES[k]));
    $('#inventory').innerHTML = inv.length ? inv.map((i) => `<li>${i}</li>`).join('') : '<li class="empty">—</li>';
    $('#prompt').textContent = target ? `[E] ${target.label}` : '';
    $('#message').textContent = g.message ? g.message.text : '';
    $('#message').style.opacity = g.message ? Math.min(1, g.message.t) : 0;
    $('#hurt').style.opacity = p.hurtFlash > 0 ? p.hurtFlash * 1.6 : p.hp === 1 ? 0.25 + Math.sin(g.t * 6) * 0.1 : 0;
  }

  function finish(kind) {
    screen = 'over';
    unlock();
    const time = `${Math.floor(g.t / 60)} min ${String(Math.floor(g.t % 60)).padStart(2, '0')} s`;
    if (kind === 'win') {
      $('#winStats').innerHTML = `<li>Temps : ${time}</li><li>Documents lus : ${g.read.size} / ${Object.keys(B.NOTES).length}</li>`;
      setTimeout(() => show('win'), 800);
    } else {
      $('#deadStats').innerHTML = `<li>Temps survécu : ${time}</li><li>Documents lus : ${g.read.size} / ${Object.keys(B.NOTES).length}</li>`;
      setTimeout(() => show('dead'), 1200);
    }
  }

  // ---------- boucle ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (g) {
      let target = null;
      if (screen === 'play') {
        const turn = ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 2.2 * dt;
        const tilt = ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * 1.5 * dt;
        B.update(g, dt, {
          forward: keys.KeyW, back: keys.KeyS, left: keys.KeyA, right: keys.KeyD,
          sprint: keys.ShiftLeft || keys.ShiftRight,
          dyaw: mdx * SENS + turn, dpitch: -mdy * SENS + tilt,
        });
        mdx = mdy = 0;
        target = B.target(g);
        for (const e of g.events) {
          if (e.type === 'note') openNote(e.id);
          else if (e.type === 'step') SND.play('step', { loud: e.loud, indoor: g.indoor > 0.5 });
          else SND.play(e.type);
          if (e.type === 'win' || e.type === 'dead') finish(e.type === 'win' ? 'win' : 'dead');
        }
        g.events.length = 0;
      }
      SND.update(dt, g.nearest ?? 99, g.player.hp, g.over || screen !== 'play');
      B.render(g);
      hud(target);
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('DOMContentLoaded', () => {
    try {
      B.initRender($('#view'));
    } catch (e) {
      $('#title .box').innerHTML = `<h1>BRUME</h1><p>${e.message}</p><p>Essaie avec un navigateur récent (Chrome, Firefox, Edge).</p>`;
      return;
    }
    show('title');
    $('#startBtn').addEventListener('click', start);
    $('#resumeBtn').addEventListener('click', () => setPause(false));
    $('#quitBtn').addEventListener('click', () => { g = null; screen = 'title'; SND.pause(true); show('title'); });
    $('#retryBtn').addEventListener('click', start);
    $('#againBtn').addEventListener('click', start);
    $('#noteClose').addEventListener('click', closeNote);
    $('#view').addEventListener('click', () => { if (screen === 'play' && !locked) lock(); });

    document.addEventListener('pointerlockchange', () => {
      locked = document.pointerLockElement === $('#view');
      if (!locked && wantLock && screen === 'play') { unlockedAt = performance.now(); setPause(true); } // Échap libère la souris → pause
    });
    document.addEventListener('mousemove', (e) => { if (locked) { mdx += e.movementX; mdy += e.movementY; } });
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (screen === 'note' && (e.code === 'KeyE' || e.code === 'Escape' || e.code === 'Enter')) { closeNote(); return; }
      if (e.code === 'KeyE') interact();
      if (e.code === 'KeyF' && screen === 'play' && g && !g.over) {
        if (g.player.battery > 0) { g.player.flash = !g.player.flash; SND.play('flash'); }
      }
      if (e.code === 'KeyH' && screen === 'play' && g) B.useDrink(g);
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (performance.now() - unlockedAt < 400) return; // la même pression d'Échap a déjà mis en pause
        if (screen === 'pause') setPause(false); else if (screen === 'play') setPause(true);
      }
      if (e.code === 'Enter' && screen === 'title') start();
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.addEventListener('blur', () => { Object.keys(keys).forEach((k) => { keys[k] = false; }); });

    requestAnimationFrame(frame);
  });

  B.debug = () => g; // pour les tests et la console
})(window.B, window.SND);
