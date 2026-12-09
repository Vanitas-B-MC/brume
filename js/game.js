/*
 * Gameplay : joueur, objets, portes, courant électrique, créatures, objectifs.
 */
window.B = window.B || {};
(function (B) {
  'use strict';
  const C = (r, c) => B.center(r, c);

  B.NOTES = {
    carnet: {
      title: 'Carnet — page arrachée',
      text: 'Je suis revenue chercher Léa à l’école. Le portail s’est refermé derrière moi, d’un coup, comme si quelqu’un l’avait poussé.\n\nOn dit que le directeur gardait toutes les clés dans son bureau. Il faut que je sorte d’ici avant que la brume ne s’épaississe.',
    },
    concierge: {
      title: 'Message du concierge',
      text: 'Coupure générale depuis l’orage.\n\nLa porte du bureau du directeur est à verrouillage électrique : sans courant, elle reste fermée. Le tableau électrique est dans le couloir central.\n\nJ’ai rangé les fusibles de rechange dans la salle du fond, côté gauche.',
    },
    directeur: {
      title: 'Journal du directeur',
      text: 'Il n’est jamais parti. Il nous observe depuis les coins, sous son grand chapeau noir.\n\nQuand on le regarde, il se cache. Quand on lui tourne le dos, il se rapproche. Gardez votre lampe allumée et regardez derrière vous. Fermez les portes : il ne sait pas les ouvrir.\n\nLa clé du portail est sur mon bureau. Partez.',
    },
    dessin: {
      title: 'Dessin d’enfant',
      text: 'Un dessin au crayon de couleur : l’école, des silhouettes très grandes et très fines entre les arbres, et un mot écrit en rouge, en lettres tremblantes :\n\n« ILS ATTENDENT LA NUIT »',
    },
  };

  const ITEMS = () => [
    { type: 'note', id: 'carnet', ...C(21, 11) },
    { type: 'note', id: 'concierge', ...C(7, 5) },
    { type: 'note', id: 'directeur', ...C(10, 17) },
    { type: 'note', id: 'dessin', ...C(16, 17) },
    { type: 'fuse', ...C(16, 5) },
    { type: 'gatekey', ...C(11, 17) },
    { type: 'battery', ...C(11, 5) },
    { type: 'battery', ...C(17, 16) },
    { type: 'battery', ...C(3, 23) },
    { type: 'drink', ...C(7, 17) },
    { type: 'drink', ...C(23, 2) },
  ];
  B.ITEM_NAMES = { note: 'Document', fuse: 'Fusible', gatekey: 'Clé du portail', battery: 'Pile', drink: 'Boisson de soin' };

  // Lampes du couloir (allumées quand le courant revient) et lampadaires extérieurs
  B.HALL_LAMPS = [7, 11, 15].map((r) => ({ x: 24, z: r * 2 + 1 }));

  function monster(r, c) {
    const p = C(r, c);
    return { x: p.x, z: p.z, state: 'stalk', path: [], wait: 2 + Math.random() * 3, peek: null, lean: 0, stun: 0, t: Math.random() * 10, face: 0, speed: 0 };
  }

  B.newGame = () => {
    // portes refermées
    B.doors.forEach((d) => { d.open = false; d.t = 0; });
    const s = C(22, 12);
    return {
      t: 0, over: null,
      player: { x: s.x, z: s.z, yaw: 0, pitch: 0, hp: 3, stamina: 1, battery: 1, flash: true, inv: 0, bob: 0, moving: false, sprinting: false, exhausted: false, hurtFlash: 0 },
      items: ITEMS(),
      have: new Set(),
      read: new Set(),
      flags: { power: false, triedOffice: false, gateOpen: false },
      monsters: [monster(12, 11)], // un seul Guetteur
      message: null,
      events: [], // sons et effets à jouer par main.js
      indoor: 0,
    };
  };

  B.say = (g, text, t = 3.5) => { g.message = { text, t }; };

  B.objective = (g) => {
    const f = g.flags;
    if (f.gateOpen) return 'Fuis par le portail, au nord de la cour.';
    if (g.have.has('gatekey')) return 'Ouvre le portail au nord de la cour.';
    if (f.power) return 'Récupère la clé dans le bureau du directeur.';
    if (g.have.has('fuse')) return 'Remets le courant au tableau électrique du couloir.';
    if (g.read.has('concierge') || f.triedOffice) return 'Trouve un fusible pour le tableau électrique.';
    if (g.read.has('carnet')) return 'Entre dans l’école et trouve le bureau du directeur.';
    return 'Trouve un moyen d’ouvrir le portail.';
  };

  // ---------- interaction ----------
  // Renvoie l'élément regardé à portée : { kind, label, act() }
  B.target = (g) => {
    const p = g.player;
    const fx = Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best = null, bestD = 2.5;
    const consider = (x, z, maxD, make) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d > maxD || d > bestD) return;
      if ((dx * fx + dz * fz) / (d || 1) < 0.72 && d > 0.6) return;
      bestD = d;
      best = make();
    };
    for (const it of g.items) {
      consider(it.x, it.z, 1.9, () => ({ label: it.type === 'note' ? `Lire : ${B.NOTES[it.id].title}` : `Ramasser : ${B.ITEM_NAMES[it.type]}`, act: () => pickup(g, it) }));
    }
    for (const d of B.doors) {
      const c = C(d.r, d.c);
      const label = d.kind === 'G' ? 'Portail' : d.kind === 'L' ? 'Porte du bureau' : d.open ? 'Fermer la porte' : 'Ouvrir la porte';
      consider(c.x, c.z, 2.5, () => ({ label, act: () => useDoor(g, d) }));
    }
    const fb = C(9, 14);
    consider(fb.x - 1, fb.z, 1.7, () => ({ label: 'Tableau électrique', act: () => useFuseBox(g) }));
    return best;
  };

  function pickup(g, it) {
    g.items = g.items.filter((x) => x !== it);
    const p = g.player;
    switch (it.type) {
      case 'note':
        g.read.add(it.id);
        g.events.push({ type: 'note', id: it.id });
        g.events.push({ type: 'paper' });
        return;
      case 'battery':
        p.battery = Math.min(1, p.battery + 0.5);
        B.say(g, 'Pile : la lampe est rechargée.');
        break;
      case 'drink':
        if (p.hp < 3) { p.hp++; B.say(g, 'Tu te sens un peu mieux.'); } else { g.have.add('drink'); B.say(g, 'Boisson de soin gardée pour plus tard.'); }
        break;
      default:
        g.have.add(it.type);
        B.say(g, `${B.ITEM_NAMES[it.type]} ${it.type === 'gatekey' ? 'récupérée' : 'récupéré'}.`);
    }
    g.events.push({ type: 'pickup' });
  }

  function useDoor(g, d) {
    if (d.kind === 'G') {
      if (g.flags.gateOpen) return;
      if (!g.have.has('gatekey')) { B.say(g, 'Le portail est fermé par un gros cadenas rouillé.'); g.events.push({ type: 'locked' }); return; }
      d.open = true;
      g.flags.gateOpen = true;
      B.say(g, 'Le cadenas cède. Le portail s’ouvre en grinçant…');
      g.events.push({ type: 'gate' });
      return;
    }
    if (d.kind === 'L') {
      if (!g.flags.power) {
        g.flags.triedOffice = true;
        B.say(g, 'Porte du bureau du directeur. Verrouillage électrique : pas de courant.');
        g.events.push({ type: 'locked' });
      }
      return;
    }
    // portes en bois : on peut les ouvrir et les refermer (sauf si quelqu'un est dans l'encadrement)
    if (d.open) {
      const occupied = [g.player, ...g.monsters].some((o) => { const t = B.tileOf(o.x, o.z); return t.r === d.r && t.c === d.c; });
      if (occupied) return;
    }
    d.open = !d.open;
    g.events.push({ type: 'door' });
  }

  function useFuseBox(g) {
    if (g.flags.power) { B.say(g, 'Le tableau ronronne. Le courant est rétabli.'); return; }
    if (!g.have.has('fuse')) { B.say(g, 'Tableau électrique. Un emplacement de fusible est vide.'); g.flags.triedOffice = true; g.events.push({ type: 'locked' }); return; }
    g.have.delete('fuse');
    g.flags.power = true;
    const office = B.doors.find((d) => d.kind === 'L');
    office.open = true;
    B.say(g, 'Le courant revient… Tu as l’impression d’être observé.', 5);
    g.events.push({ type: 'power' });
  }

  B.useDrink = (g) => {
    const p = g.player;
    if (!g.have.has('drink') || p.hp >= 3) return;
    g.have.delete('drink');
    p.hp++;
    B.say(g, 'Tu bois la boisson de soin.');
    g.events.push({ type: 'pickup' });
  };

  // ---------- mise à jour ----------
  B.update = (g, dt, input) => {
    g.t += dt;
    const p = g.player;
    if (g.message) { g.message.t -= dt; if (g.message.t <= 0) g.message = null; }
    for (const d of B.doors) d.t = Math.max(0, Math.min(1, d.t + (d.open ? dt : -dt) * (d.kind === 'G' ? 0.5 : 1.8)));
    if (g.over) return;

    // regard
    p.yaw += input.dyaw;
    p.pitch = Math.max(-1.2, Math.min(1.2, p.pitch + input.dpitch));

    // déplacement
    const fx = Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = Math.sin(p.yaw);
    let mx = (input.forward ? 1 : 0) - (input.back ? 1 : 0), ms = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ml = Math.hypot(mx, ms);
    p.moving = ml > 0;
    if (p.stamina <= 0.01) p.exhausted = true;
    if (p.exhausted && p.stamina > 0.35) p.exhausted = false;
    p.sprinting = input.sprint && p.moving && !p.exhausted && mx > 0;
    const speed = p.sprinting ? 4.4 : 2.5;
    if (ml) {
      mx /= ml; ms /= ml;
      p.x += (fx * mx + rx * ms) * speed * dt;
      p.z += (fz * mx + rz * ms) * speed * dt;
      B.collide(p, 0.3);
      const before = Math.floor(p.bob / Math.PI);
      p.bob += dt * (p.sprinting ? 13 : 8.5);
      if (Math.floor(p.bob / Math.PI) !== before) g.events.push({ type: 'step', loud: p.sprinting });
    }
    p.stamina = Math.max(0, Math.min(1, p.stamina + (p.sprinting ? -0.22 : 0.13) * dt));

    // lampe torche
    if (p.flash) {
      p.battery = Math.max(0, p.battery - dt / 170);
      if (p.battery <= 0) { p.flash = false; B.say(g, 'La pile de la lampe est vide.'); }
    }
    p.inv = Math.max(0, p.inv - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // intérieur / extérieur (pour l'ambiance et le brouillard)
    const tile = B.tileOf(p.x, p.z);
    g.indoor += ((B.isIndoor(tile.r, tile.c) ? 1 : 0) - g.indoor) * Math.min(1, dt * 2);

    // sortie
    if (B.ch(tile.r, tile.c) === 'X') { g.over = 'win'; g.events.push({ type: 'win' }); return; }

    updateMonsters(g, dt);
  };

  /*
   * Les Guetteurs : ils ne foncent pas sur le joueur.
   *  - quand on ne les regarde pas, ils avancent lentement de coin en coin ;
   *  - arrivés à un coin, ils s'arrêtent et observent, à moitié cachés par le mur ;
   *  - dès qu'on les voit, ils filent se cacher hors de vue ;
   *  - vus de trop près, ils disparaissent dans un cri ; pas vus de près, ils attaquent.
   */
  const VIEW_COS = 0.8; // demi-angle de vision du joueur (environ 37°)

  // Distance jusqu'à laquelle le joueur distingue quelque chose (lampe, brouillard, obscurité)
  const viewRange = (g) => (g.player.flash ? 15 : g.indoor > 0.5 ? 4.5 : 8);

  // Le joueur voit-il ce point ? (dans son champ de vision, sans mur entre les deux, assez éclairé)
  function playerSees(g, x, z) {
    const p = g.player;
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.01) return true;
    const range = viewRange(g);
    if (d > range) return false;
    if ((dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / d < VIEW_COS) return false;
    return B.lineOfSight(p.x, p.z, x, z);
  }

  // Cases accessibles autour du monstre, avec leur distance de parcours
  function reachable(from, maxDepth) {
    const out = [{ ...from, depth: 0 }];
    const seen = new Set([`${from.r},${from.c}`]);
    for (let i = 0; i < out.length; i++) {
      const cur = out[i];
      if (cur.depth >= maxDepth) continue;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const r = cur.r + dr, c = cur.c + dc, k = `${r},${c}`;
        if (seen.has(k) || B.blocked(r, c) || B.ch(r, c) === 'X') continue;
        seen.add(k);
        out.push({ r, c, depth: cur.depth + 1 });
      }
    }
    return out;
  }

  // Côté du mur voisin le plus « perpendiculaire » à la ligne de vue (pour se tenir contre l'angle)
  function wallSide(t, toPlayer) {
    let best = null, bestScore = 0.35;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!B.isSolid(t.r + dr, t.c + dc)) continue;
      const score = 1 - Math.abs(dc * toPlayer.x + dr * toPlayer.z);
      if (score > bestScore) { bestScore = score; best = { x: dc, z: dr }; }
    }
    return best;
  }

  function findPeekSpot(g, m) {
    const p = g.player;
    const mt = B.tileOf(m.x, m.z);
    const dist = Math.hypot(p.x - m.x, p.z - m.z);
    const want = Math.max(2, dist - 3);
    let best = null, bestScore = -Infinity;
    for (const t of reachable(mt, 10)) {
      const c = B.center(t.r, t.c);
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < 1.6 || d > dist + 0.5) continue;
      if (!B.lineOfSight(c.x, c.z, p.x, p.z)) continue; // il doit pouvoir regarder le joueur
      if (playerSees(g, c.x, c.z)) continue; // sans être dans son champ de vision maintenant
      const side = wallSide(t, { x: (p.x - c.x) / d, z: (p.z - c.z) / d });
      const score = -Math.abs(d - want) * 2 + (side ? 3 : 0) - t.depth * 0.15 + Math.random() * 0.5;
      if (score > bestScore) { bestScore = score; best = { r: t.r, c: t.c, side }; }
    }
    return best;
  }

  // Cachette la plus proche : derrière un mur, ou assez loin pour disparaître dans le noir et la brume
  function findHideSpot(g, m) {
    const p = g.player;
    const mt = B.tileOf(m.x, m.z);
    const far = viewRange(g) + 1.5;
    for (const t of reachable(mt, 14)) {
      const c = B.center(t.r, t.c);
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < 3) continue;
      if (!B.lineOfSight(p.x, p.z, c.x, c.z) || d > far) return t;
    }
    return null;
  }

  // Réapparaît loin, hors de vue (après un cri ou une attaque)
  function vanish(g, m) {
    const p = g.player;
    for (let i = 0; i < 60; i++) {
      const r = 2 + Math.floor(Math.random() * (B.ROWS - 4)), c = 1 + Math.floor(Math.random() * (B.COLS - 2));
      if (B.blocked(r, c) || B.ch(r, c) === 'X') continue;
      const cc = B.center(r, c);
      if (Math.hypot(cc.x - p.x, cc.z - p.z) > 14 && !B.lineOfSight(p.x, p.z, cc.x, cc.z)) {
        Object.assign(m, { x: cc.x, z: cc.z, state: 'stalk', path: [], wait: 3, peek: null, lean: 0 });
        return;
      }
    }
  }

  function moveAlong(m, speed, dt) {
    if (!m.path.length) return false;
    const n = B.center(m.path[0].r, m.path[0].c);
    const dx = n.x - m.x, dz = n.z - m.z, d = Math.hypot(dx, dz);
    if (d < 0.15) { m.path.shift(); return true; }
    const step = Math.min(d, speed * dt);
    m.x += (dx / d) * step;
    m.z += (dz / d) * step;
    m.speed = speed;
    return true;
  }

  function updateMonsters(g, dt) {
    const p = g.player;
    let nearest = Infinity;
    for (const m of g.monsters) {
      m.t += dt;
      m.speed = 0;
      const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz);
      nearest = Math.min(nearest, d);
      m.face = Math.atan2(-dx / (d || 1), -dz / (d || 1)); // il regarde toujours le joueur
      if (m.stun > 0) { m.stun -= dt; continue; }

      // Le joueur le voit-il ? (on teste la tête, qui dépasse de l'angle quand il guette)
      const headX = m.x + (m.peek && m.peek.side ? -m.peek.side.x * 0.25 : 0);
      const headZ = m.z + (m.peek && m.peek.side ? -m.peek.side.z * 0.25 : 0);
      const seen = playerSees(g, headX, headZ);
      m.seenT = seen ? (m.seenT || 0) + dt : 0;

      if (seen && m.state !== 'hide') {
        if (d < 2.2) {
          // trop près et regardé dans les yeux : il hurle et disparaît
          g.events.push({ type: 'vanish' });
          p.hurtFlash = Math.max(p.hurtFlash, 0.35);
          vanish(g, m);
          continue;
        }
        if (m.seenT > 0.25) { // petit temps de réaction, le temps de bien l'apercevoir
          const spot = findHideSpot(g, m);
          if (!m.spottedOnce || g.t - m.spottedOnce > 8) { g.events.push({ type: 'spotted' }); m.spottedOnce = g.t; }
          if (spot) { m.state = 'hide'; m.path = B.path(B.tileOf(m.x, m.z), spot) || []; m.peek = null; }
          else m.state = 'frozen'; // nulle part où se cacher : il ne bouge plus tant qu'on le regarde
        }
      }

      switch (m.state) {
        case 'hide':
          if (!moveAlong(m, 4.2, dt)) { m.state = 'stalk'; m.wait = 1.5 + Math.random(); }
          break;
        case 'frozen':
          if (!seen) { m.state = 'stalk'; m.wait = 0.5; }
          break;
        case 'peek':
          m.lean += ((m.peek && m.peek.side ? 0.3 : 0) - m.lean) * Math.min(1, dt * 3);
          m.wait -= dt;
          if (m.wait <= 0) { m.state = 'stalk'; m.wait = 0; }
          break;
        case 'move':
          if (!moveAlong(m, 1.5, dt)) {
            m.state = 'peek';
            m.wait = 2.5 + Math.random() * 2;
          }
          break;
        default: { // 'stalk' : choisir le prochain coin d'où observer
          m.lean *= 0.9;
          m.wait = (m.wait || 0) - dt;
          if (m.wait > 0) break;
          if (d < 3.6 && B.lineOfSight(m.x, m.z, p.x, p.z)) { m.state = 'creep'; break; }
          const spot = findPeekSpot(g, m);
          if (spot) {
            m.path = B.path(B.tileOf(m.x, m.z), spot) || [];
            m.peek = spot;
            m.state = 'move';
          } else {
            // pas de coin intéressant : il se rapproche simplement
            m.path = (B.path(B.tileOf(m.x, m.z), B.tileOf(p.x, p.z)) || []).slice(0, 3);
            m.peek = null;
            m.state = 'move';
          }
        }
      }

      // Tout près et pas regardé : il s'avance dans le dos du joueur
      if (m.state === 'creep') {
        if (d > 4.2) m.state = 'stalk';
        else {
          m.x += (dx / d) * 1.9 * dt;
          m.z += (dz / d) * 1.9 * dt;
          m.speed = 1.9;
        }
      }

      // Pendant qu'il guette, il se colle contre le mur pour n'en laisser dépasser que la tête
      if (m.state === 'peek' && m.peek && m.peek.side) {
        const c = B.center(m.peek.r, m.peek.c);
        const tx = c.x + m.peek.side.x * 0.62, tz = c.z + m.peek.side.z * 0.62;
        m.x += (tx - m.x) * Math.min(1, dt * 4);
        m.z += (tz - m.z) * Math.min(1, dt * 4);
      }
      B.collide(m, 0.3);

      // attaque
      if (d < 0.95 && p.inv <= 0) {
        p.hp--;
        p.inv = 2;
        p.hurtFlash = 0.5;
        g.events.push({ type: 'hurt' });
        if (p.hp <= 0) { g.over = 'dead'; g.events.push({ type: 'dead' }); } else vanish(g, m);
      }
    }
    g.nearest = nearest;
  }
})(window.B);
